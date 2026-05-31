import { useEffect, useState, useMemo, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Navigation } from "lucide-react";
import ServiFlowLogo from "@/components/ServiFlowLogo";

/* ── Fix default marker icons ──────────────────────────────── */

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

/* ── Custom Icons ──────────────────────────────────────────── */

const createSvgIcon = (color: string, emoji: string) =>
  L.divIcon({
    html: `<div style="
      width:36px;height:36px;border-radius:50%;
      background:${color};color:white;
      display:flex;align-items:center;justify-content:center;
      font-size:18px;box-shadow:0 2px 8px rgba(0,0,0,0.3);
      border:2px solid white;
    ">${emoji}</div>`,
    className: "",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });

const proIcon = createSvgIcon("#1e3a5f", "🔧");
const storeIcon = createSvgIcon("#f59e0b", "🏪");
const clientIcon = createSvgIcon("#10b981", "🏠");
const baseIcon = createSvgIcon("#6b7280", "📍");

/* ── Real Coordinates (constants) ──────────────────────────── */

const MACKENZIE_BASE = { lat: -23.4985, lng: -46.8322 };

export interface PartnerStore {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export const PARTNER_STORES: PartnerStore[] = [
  { name: "Leroy Merlin – Tamboré", address: "Av. Tucunaré, 125", lat: -23.5042, lng: -46.8335 },
  { name: "Sodimac – Tamboré", address: "Al. Araguaia, 1801", lat: -23.5011, lng: -46.8320 },
  { name: "Cobasi – Tamboré", address: "Al. Araguaia, 2021", lat: -23.5035, lng: -46.8345 },
];

const DEFAULT_CLIENT = { lat: -23.5120, lng: -46.8400 };

/* ── LERP helper ───────────────────────────────────────────── */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ── Geocode simulation (deterministic) ────────────────────── */

const simulateGeocode = (address: string): { lat: number; lng: number } => {
  let hash = 0;
  for (let i = 0; i < address.length; i++) {
    hash = ((hash << 5) - hash + address.charCodeAt(i)) | 0;
  }
  const latOffset = ((hash % 100) / 100) * 0.015 - 0.0075;
  const lngOffset = (((hash >> 8) % 100) / 100) * 0.015 - 0.0075;
  return {
    lat: MACKENZIE_BASE.lat + latOffset,
    lng: MACKENZIE_BASE.lng + lngOffset,
  };
};

/* ── Generate route waypoints ──────────────────────────────── */

const generateRoutePoints = (
  start: { lat: number; lng: number },
  end: { lat: number; lng: number },
  steps: number = 50
): [number, number][] => {
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push([lerp(start.lat, end.lat, t), lerp(start.lng, end.lng, t)]);
  }
  return points;
};

/* ── Map auto-fit blindado contra re-renderizações cíclicas ── */

const FitBounds = ({ bounds }: { bounds: L.LatLngBounds }) => {
  const map = useMap();
  const previousBoundsKey = useRef("");

  useEffect(() => {
    // Cria uma assinatura de texto única para os limites atuais
    const currentKey = `${bounds.getSouthWest().toString()}-${bounds.getNorthEast().toString()}`;
    
    // Só força o reposicionamento físico do mapa se os limites estáticos mudarem de fato
    // Isso evita travar o navegador enquanto o marcador do profissional caminha
    if (previousBoundsKey.current !== currentKey) {
      previousBoundsKey.current = currentKey;
      map.fitBounds(bounds, { padding: [40, 40], animate: true, duration: 0.5 });
    }
  }, [map, bounds]);
  return null;
};

/* ── Tracking Phases ───────────────────────────────────────── */

export type TrackingPhase = "idle" | "to_store" | "at_store" | "to_client" | "arrived";

export interface TrackingMapProps {
  phase: TrackingPhase;
  active: boolean;
  professionalPosition?: [number, number] | null;
  selectedStore?: PartnerStore | null;
  clientAddress?: string | null;
  clientCoords?: { lat: number; lng: number } | null;
}

const ANIMATION_DURATION_MS = 10_000; 
const TOTAL_STEPS = 50;

const TrackingMap = ({
  phase,
  active,
  professionalPosition = null,
  selectedStore = null,
  clientAddress = null,
  clientCoords = null,
}: TrackingMapProps) => {
  const [animProgress, setAnimProgress] = useState(0); 
  const animRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const clientDest = useMemo(() => {
    if (clientCoords) return clientCoords;
    if (clientAddress) return simulateGeocode(clientAddress);
    return DEFAULT_CLIENT;
  }, [clientCoords, clientAddress]);

  const routePoints = useMemo(() => {
    if (phase === "to_store" && selectedStore) {
      return generateRoutePoints(MACKENZIE_BASE, selectedStore, TOTAL_STEPS);
    }
    if (phase === "to_client" && selectedStore) {
      return generateRoutePoints(selectedStore, clientDest, TOTAL_STEPS);
    }
    if (phase === "to_client" && !selectedStore) {
      return generateRoutePoints(MACKENZIE_BASE, clientDest, TOTAL_STEPS);
    }
    return [];
  }, [phase, selectedStore, clientDest]);

  // Sincroniza e reseta o progresso da animação imediatamente na mudança de fase
  useEffect(() => {
    if (!active || professionalPosition) return;
    if (phase !== "to_store" && phase !== "to_client") return;
    if (routePoints.length === 0) return;

    setAnimProgress(0);
    startTimeRef.current = performance.now();

    const tick = () => {
      const elapsed = performance.now() - startTimeRef.current;
      const t = Math.min(elapsed / ANIMATION_DURATION_MS, 1);
      const step = Math.round(t * TOTAL_STEPS);
      
      setAnimProgress(step);

      if (t < 1) {
        animRef.current = requestAnimationFrame(tick);
      }
    };

    animRef.current = requestAnimationFrame(tick);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [phase, active, professionalPosition, routePoints]);

  const proPosition: [number, number] = useMemo(() => {
    if (professionalPosition) return professionalPosition;
    if (phase === "idle") return [MACKENZIE_BASE.lat, MACKENZIE_BASE.lng];
    if (phase === "at_store" && selectedStore) return [selectedStore.lat, selectedStore.lng];
    if (phase === "arrived") return [clientDest.lat, clientDest.lng];
    if (routePoints.length > 0) {
      // Garante índice seguro mesmo se a mudança de array do useMemo coincidir com o tick pendente
      const idx = Math.min(animProgress, routePoints.length - 1);
      return routePoints[idx] || [MACKENZIE_BASE.lat, MACKENZIE_BASE.lng];
    }
    return [MACKENZIE_BASE.lat, MACKENZIE_BASE.lng];
  }, [professionalPosition, phase, selectedStore, clientDest, routePoints, animProgress]);

  // Modificado para fixar os limites nos pontos estáticos da rota ativa, trazendo fluidez
  const staticBounds = useMemo(() => {
    const points: [number, number][] = [[MACKENZIE_BASE.lat, MACKENZIE_BASE.lng], [clientDest.lat, clientDest.lng]];
    if (selectedStore) points.push([selectedStore.lat, selectedStore.lng]);

    const lats = points.map((p) => p[0]);
    const lngs = points.map((p) => p[1]);
    
    return L.latLngBounds(
      [Math.min(...lats), Math.min(...lngs)],
      [Math.max(...lats), Math.max(...lngs)]
    ).pad(0.2);
  }, [clientDest, selectedStore]);

  const traveledRoute = useMemo(() => routePoints.slice(0, animProgress + 1), [routePoints, animProgress]);
  const remainingRoute = useMemo(() => routePoints.slice(animProgress), [routePoints, animProgress]);

  const etaText = useMemo(() => {
    if (phase === "idle") return "Profissional na base – Av. Mackenzie, 905";
    if (phase === "to_store" && selectedStore) {
      const pct = Math.round((animProgress / TOTAL_STEPS) * 100);
      return pct >= 100
        ? `Chegou em ${selectedStore.name}`
        : `A caminho de ${selectedStore.name} – ${100 - pct}%`;
    }
    if (phase === "at_store" && selectedStore) return `Na loja: ${selectedStore.name}`;
    if (phase === "to_client") {
      const pct = Math.round((animProgress / TOTAL_STEPS) * 100);
      return pct >= 100
        ? "Profissional chegou ao destino!"
        : `A caminho do cliente – ${100 - pct}%`;
    }
    if (phase === "arrived") return "Profissional chegou ao destino!";
    return "";
  }, [phase, selectedStore, animProgress]);

  if (!active) return null;

  return (
    <div className="rounded-xl border bg-card overflow-hidden space-y-0">
      <div className="h-[300px] relative">
        <MapContainer
          center={[MACKENZIE_BASE.lat, MACKENZIE_BASE.lng]}
          zoom={15}
          scrollWheelZoom={false}
          className="h-full w-full z-0"
          style={{ borderRadius: "0.75rem 0.75rem 0 0" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds bounds={staticBounds} />

          <Marker position={[MACKENZIE_BASE.lat, MACKENZIE_BASE.lng]} icon={baseIcon}>
            <Popup>Base: Av. Mackenzie, 905 – Tamboré</Popup>
          </Marker>

          {selectedStore && (
            <Marker position={[selectedStore.lat, selectedStore.lng]} icon={storeIcon}>
              <Popup>{selectedStore.name}<br />{selectedStore.address}</Popup>
            </Marker>
          )}

          <Marker position={[clientDest.lat, clientDest.lng]} icon={clientIcon}>
            <Popup>{clientAddress || "Endereço do Cliente"}</Popup>
          </Marker>

          <Marker position={proPosition} icon={proIcon}>
            <Popup>Profissional</Popup>
          </Marker>

          {traveledRoute.length > 1 && (
            <Polyline positions={traveledRoute} pathOptions={{ color: "#1e3a5f", weight: 4, opacity: 0.9 }} />
          )}

          {remainingRoute.length > 1 && (
            <Polyline positions={remainingRoute} pathOptions={{ color: "#1e3a5f", weight: 3, opacity: 0.3, dashArray: "8 8" }} />
          )}
        </MapContainer>

        <div className="absolute top-3 right-3 z-[1000] bg-white/80 backdrop-blur-sm rounded-lg px-2 py-1 shadow-sm">
          <ServiFlowLogo size="sm" showText={false} />
        </div>
      </div>

      <div className="p-4 space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-navy/10 flex items-center justify-center">
            <Navigation size={14} className="text-navy" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{etaText}</p>
            <p className="text-xs text-muted-foreground">
              {phase === "to_store" ? "Indo buscar materiais" : phase === "to_client" ? "Indo para o endereço do serviço" : ""}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrackingMap;
