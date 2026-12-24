import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Bike, ExternalLink, Home, MapPin, Navigation, Store } from 'lucide-react';
import {
  BHINMAL_CENTER_LAT,
  BHINMAL_CENTER_LNG,
  buildGoogleMapsDirUrl,
  calculateDistanceKm,
  isValidCoord,
} from '../types';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

interface RouteOverlayProps {
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  onSummary?: (summary: RouteSummary | null) => void;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

function serializeCoord(lat?: number, lng?: number): string {
  if (!isValidCoord(lat, lng)) return '';
  // Round to ~11m (4 decimals) so tiny GPS jitter doesn't spam Routes API quota
  return `${lat!.toFixed(4)},${lng!.toFixed(4)}`;
}

function DeliveryRouteOverlay({
  originLat,
  originLng,
  destLat,
  destLng,
  onSummary,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);
  const onSummaryRef = useRef(onSummary);

  useEffect(() => {
    onSummaryRef.current = onSummary;
  });

  const originKey = serializeCoord(originLat, originLng);
  const destKey = serializeCoord(destLat, destLng);

  useEffect(() => {
    if (!originKey || !destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onSummaryRef.current?.(null);
      return;
    }

    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    const [oLat, oLng] = originKey.split(',').map(Number);
    const [dLat, dLng] = destKey.split(',').map(Number);
    if (!isValidCoord(oLat, oLng) || !isValidCoord(dLat, dLng)) return;

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: oLat, lng: oLng },
        destination: { lat: dLat, lng: dLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        const primary = routes?.[0];
        if (!primary) {
          onSummaryRef.current?.(null);
          return;
        }
        const created = primary.createPolylines();
        created.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#E85D04',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = created;
        if (primary.viewport) {
          map.fitBounds(primary.viewport, 48);
        }
        onSummaryRef.current?.({
          distanceMeters: primary.distanceMeters ?? 0,
          durationMillis: primary.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        const msg = String(err ?? '');
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onSummaryRef.current?.(null);
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, originKey, destKey]);

  return null;
}

interface FitBoundsHelperProps {
  pointsKey: string;
}

function FitBoundsHelper({ pointsKey }: FitBoundsHelperProps) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  useEffect(() => {
    if (!map || !coreLib || !pointsKey) return;
    const pts = pointsKey
      .split('|')
      .map((s) => s.split(',').map(Number))
      .filter((pair) => pair.length === 2 && isValidCoord(pair[0], pair[1]));
    if (pts.length === 0) return;
    if (pts.length === 1) {
      map.setCenter({ lat: pts[0][0], lng: pts[0][1] });
      map.setZoom(15);
      return;
    }
    const bounds = new coreLib.LatLngBounds();
    pts.forEach(([lat, lng]) => bounds.extend({ lat, lng }));
    map.fitBounds(bounds, 52);
  }, [map, coreLib, pointsKey]);

  return null;
}

interface MarkerWithPopupProps {
  position: { lat: number; lng: number };
  title: string;
  subtitle?: string;
  variant: 'rider' | 'customer' | 'hotel';
}

function LivePin({ position, title, subtitle, variant }: MarkerWithPopupProps) {
  const [open, setOpen] = useState(false);
  const [markerRef, marker] = useAdvancedMarkerRef();

  const colors =
    variant === 'rider'
      ? 'bg-[#E85D04] border-white text-white shadow-lg ring-4 ring-[#E85D04]/30'
      : variant === 'customer'
      ? 'bg-emerald-600 border-white text-white shadow-md'
      : 'bg-stone-900 border-white text-white shadow-md';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={title}
        zIndex={variant === 'rider' ? 30 : variant === 'customer' ? 20 : 10}
        onClick={() => setOpen((v) => !v)}
      >
        <div
          className={`w-9 h-9 rounded-full border-2 flex items-center justify-center ${colors} ${
            variant === 'rider' ? 'animate-pulse' : ''
          }`}
        >
          {variant === 'rider' ? (
            <Bike className="w-4 h-4" />
          ) : variant === 'customer' ? (
            <Home className="w-4 h-4" />
          ) : (
            <Store className="w-4 h-4" />
          )}
        </div>
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={200} onCloseClick={() => setOpen(false)}>
          <div className="text-xs space-y-0.5 text-stone-900 pr-2">
            <p className="font-bold">{title}</p>
            {subtitle && <p className="text-stone-600">{subtitle}</p>}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export interface LiveDeliveryMapProps {
  riderLat?: number;
  riderLng?: number;
  riderName?: string;
  riderUpdatedAt?: number;
  customerLat?: number;
  customerLng?: number;
  customerLabel?: string;
  hotelLat?: number;
  hotelLng?: number;
  hotelName?: string;
  mode: 'customer' | 'rider';
  orderStatus: string;
  heightClass?: string;
}

export function LiveDeliveryMap({
  riderLat,
  riderLng,
  riderName,
  riderUpdatedAt,
  customerLat,
  customerLng,
  customerLabel,
  hotelLat,
  hotelLng,
  hotelName,
  mode,
  orderStatus,
  heightClass = 'h-64',
}: LiveDeliveryMapProps) {
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);

  const hasRider = isValidCoord(riderLat, riderLng);
  const hasCustomer = isValidCoord(customerLat, customerLng);
  const hasHotel = isValidCoord(hotelLat, hotelLng);

  const targetCoord = useMemo(() => {
    if (orderStatus === 'picked_up' && hasCustomer) {
      return { lat: customerLat!, lng: customerLng!, label: customerLabel || 'Customer Drop' };
    }
    if (orderStatus !== 'picked_up' && hasHotel) {
      return { lat: hotelLat!, lng: hotelLng!, label: hotelName || 'Hotel Pickup' };
    }
    if (hasCustomer) {
      return { lat: customerLat!, lng: customerLng!, label: customerLabel || 'Customer Drop' };
    }
    return null;
  }, [orderStatus, hasCustomer, hasHotel, customerLat, customerLng, customerLabel, hotelLat, hotelLng, hotelName]);

  const pointsKey = useMemo(() => {
    const arr: string[] = [];
    if (hasRider) arr.push(`${riderLat!.toFixed(4)},${riderLng!.toFixed(4)}`);
    if (hasCustomer) arr.push(`${customerLat!.toFixed(4)},${customerLng!.toFixed(4)}`);
    if (hasHotel) arr.push(`${hotelLat!.toFixed(4)},${hotelLng!.toFixed(4)}`);
    return arr.join('|');
  }, [hasRider, hasCustomer, hasHotel, riderLat, riderLng, customerLat, customerLng, hotelLat, hotelLng]);

  const fallbackCenter = useMemo(() => {
    if (hasRider) return { lat: riderLat!, lng: riderLng! };
    if (hasCustomer) return { lat: customerLat!, lng: customerLng! };
    if (hasHotel) return { lat: hotelLat!, lng: hotelLng! };
    return { lat: BHINMAL_CENTER_LAT, lng: BHINMAL_CENTER_LNG };
  }, [hasRider, hasCustomer, hasHotel, riderLat, riderLng, customerLat, customerLng, hotelLat, hotelLng]);

  const straightLineKm = useMemo(() => {
    if (!hasRider || !targetCoord) return null;
    return Number(calculateDistanceKm(riderLat!, riderLng!, targetCoord.lat, targetCoord.lng).toFixed(2));
  }, [hasRider, riderLat, riderLng, targetCoord]);

  const navUrl = useMemo(() => {
    if (targetCoord) {
      return buildGoogleMapsDirUrl(
        targetCoord.lat,
        targetCoord.lng,
        hasRider ? riderLat : undefined,
        hasRider ? riderLng : undefined
      );
    }
    if (hasRider) {
      return buildGoogleMapsDirUrl(riderLat!, riderLng!);
    }
    return null;
  }, [targetCoord, hasRider, riderLat, riderLng]);

  const updatedLabel = useMemo(() => {
    if (!riderUpdatedAt) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - riderUpdatedAt) / 1000));
    if (diffSec < 15) return 'Just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    const mins = Math.floor(diffSec / 60);
    return `${mins} min ago`;
  }, [riderUpdatedAt]);

  const etaText = useMemo(() => {
    if (routeSummary && routeSummary.durationMillis > 0) {
      const mins = Math.max(1, Math.round(routeSummary.durationMillis / 60000));
      const km = (routeSummary.distanceMeters / 1000).toFixed(1);
      return `${mins} min · ${km} km`;
    }
    if (straightLineKm !== null) {
      return `~${straightLineKm} km away`;
    }
    return '';
  }, [routeSummary, straightLineKm]);

  if (!MAPS_API_KEY) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-2 text-xs text-stone-700">
        <div className="flex items-center gap-2 font-bold text-stone-900">
          <MapPin className="w-4 h-4 text-[#E85D04]" />
          <span>Google Maps Live Tracking</span>
        </div>
        <p>
          {hasRider
            ? `Delivery partner live GPS mil rahi hai (${riderLat!.toFixed(4)}, ${riderLng!.toFixed(4)})${updatedLabel ? ` · ${updatedLabel}` : ''}.`
            : 'Delivery partner location ON karte hi live map yahan dikhega.'}
        </p>
        {navUrl && (
          <a
            href={navUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-900 text-white font-bold text-xs"
          >
            <Navigation className="w-3.5 h-3.5" />
            Open in Google Maps
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-stone-200 overflow-hidden bg-white">
      <div className="px-3.5 py-2.5 bg-stone-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              hasRider ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <span className="font-bold truncate">
            {hasRider
              ? mode === 'rider'
                ? 'Live Location Sharing ON'
                : `${riderName || 'Delivery Partner'} Live`
              : 'Waiting for Rider GPS'}
          </span>
          {updatedLabel && (
            <span className="text-[11px] text-stone-300 shrink-0">· {updatedLabel}</span>
          )}
        </div>
        {etaText && (
          <span className="font-mono font-bold text-amber-300 shrink-0">{etaText}</span>
        )}
      </div>

      <div className={`w-full ${heightClass} relative`}>
        <APIProvider
          apiKey={MAPS_API_KEY}
          libraries={['marker', 'routes']}
          language="en"
          region="IN"
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={fallbackCenter}
            defaultZoom={14}
            gestureHandling="greedy"
            disableDefaultUI={false}
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="w-full h-full"
          >
            <FitBoundsHelper pointsKey={pointsKey} />

            {hasRider && (
              <LivePin
                position={{ lat: riderLat!, lng: riderLng! }}
                title={riderName || 'Delivery Partner'}
                subtitle={updatedLabel ? `Updated ${updatedLabel}` : 'On the way'}
                variant="rider"
              />
            )}

            {hasHotel && (
              <LivePin
                position={{ lat: hotelLat!, lng: hotelLng! }}
                title={hotelName || 'Hotel Kitchen'}
                subtitle="Pickup point"
                variant="hotel"
              />
            )}

            {hasCustomer && (
              <LivePin
                position={{ lat: customerLat!, lng: customerLng! }}
                title={customerLabel || 'Delivery Address'}
                subtitle="Drop location"
                variant="customer"
              />
            )}

            {hasRider && targetCoord && (
              <DeliveryRouteOverlay
                originLat={riderLat}
                originLng={riderLng}
                destLat={targetCoord.lat}
                destLng={targetCoord.lng}
                onSummary={setRouteSummary}
              />
            )}
          </GoogleMap>
        </APIProvider>
      </div>

      <div className="px-3.5 py-2.5 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-stone-600">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E85D04]" />
            Rider
          </span>
          {hasHotel && (
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-stone-900" />
              Hotel
            </span>
          )}
          {hasCustomer && (
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              Drop
            </span>
          )}
        </div>
        {navUrl && (
          <a
            href={navUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E85D04] hover:bg-[#d15203] text-white font-bold text-[11px]"
          >
            <Navigation className="w-3 h-3" />
            {mode === 'rider' ? 'Navigate in Google Maps' : 'Open Route'}
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}

export interface CustomerPinPreviewMapProps {
  lat?: number;
  lng?: number;
  areaLabel?: string;
  heightClass?: string;
  onAdjustCoords?: (lat: number, lng: number) => void;
  pinTitle?: string;
  openMapUrl?: string;
}

function PinCenterSync({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !isValidCoord(lat, lng)) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);
  return null;
}

export function CustomerPinPreviewMap({
  lat,
  lng,
  areaLabel,
  heightClass = 'h-40',
  onAdjustCoords,
  pinTitle = 'Aap Yahan Hain',
  openMapUrl,
}: CustomerPinPreviewMapProps) {
  const hasCoord = isValidCoord(lat, lng);
  if (!hasCoord) {
    return null;
  }
  const center = { lat: lat!, lng: lng! };
  const mapLink = openMapUrl || buildGoogleMapsDirUrl(center.lat, center.lng);

  if (!MAPS_API_KEY) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
        <div className="space-y-0.5 min-w-0">
          <p className="font-bold flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="truncate">{pinTitle}</span>
          </p>
          <p className="font-mono text-[11px] text-emerald-800">
            {center.lat.toFixed(5)}, {center.lng.toFixed(5)}
            {areaLabel ? ` · ${areaLabel}` : ''}
          </p>
        </div>
        <a
          href={mapLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 shrink-0"
        >
          <Navigation className="w-3 h-3" />
          Open Map
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-stone-200 overflow-hidden bg-white">
      <div className={`w-full ${heightClass} relative`}>
        <APIProvider
          apiKey={MAPS_API_KEY}
          libraries={['marker']}
          language="en"
          region="IN"
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            defaultZoom={16}
            gestureHandling="greedy"
            disableDefaultUI={false}
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={(ev) => {
              const clicked = ev.detail.latLng;
              if (onAdjustCoords && clicked && isValidCoord(clicked.lat, clicked.lng)) {
                onAdjustCoords(
                  Number(clicked.lat.toFixed(5)),
                  Number(clicked.lng.toFixed(5))
                );
              }
            }}
            className="w-full h-full"
          >
            <PinCenterSync lat={center.lat} lng={center.lng} />
            <AdvancedMarker
              position={center}
              title={areaLabel || pinTitle}
              draggable={Boolean(onAdjustCoords)}
              onDragEnd={(ev) => {
                const pos = ev.latLng;
                if (onAdjustCoords && pos) {
                  const nextLat = pos.lat();
                  const nextLng = pos.lng();
                  if (isValidCoord(nextLat, nextLng)) {
                    onAdjustCoords(
                      Number(nextLat.toFixed(5)),
                      Number(nextLng.toFixed(5))
                    );
                  }
                }
              }}
            >
              <div className="flex flex-col items-center">
                <span className="mb-1 px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-bold shadow whitespace-nowrap">
                  {pinTitle}
                </span>
                <div className="w-8 h-8 rounded-full bg-emerald-600 border-2 border-white text-white shadow-lg ring-4 ring-emerald-500/30 flex items-center justify-center">
                  <Home className="w-4 h-4" />
                </div>
              </div>
            </AdvancedMarker>
          </GoogleMap>
        </APIProvider>
      </div>
      <div className="px-3 py-1.5 bg-emerald-50/70 border-t border-emerald-100 flex items-center justify-between gap-2 text-[11px] text-emerald-900">
        <span className="truncate font-medium">
          {onAdjustCoords
            ? 'Pin galat lage to map par tap karke ya drag karke sahi jagah rakhein.'
            : areaLabel || 'Live delivery location pinned hai.'}
        </span>
        <span className="font-mono text-[10px] text-emerald-800 shrink-0">
          {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
        </span>
      </div>
    </div>
  );
}

