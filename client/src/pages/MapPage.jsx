import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, Layers } from 'lucide-react';
import { formatIst } from '../api';

export default function MapPage({ permits = [], devices = [], alerts = [], onSelectAlert }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [showPermits, setShowPermits] = useState(true);
  const [showDevices, setShowDevices] = useState(true);
  const [showAlerts, setShowAlerts] = useState(true);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [8.255, 77.36],
      zoom: 11,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (showPermits) {
      for (const p of permits) {
        const isApproved = ['APPROVED', 'FELLING_IN_PROGRESS', 'POST_FELLING_VERIFIED', 'TRANSIT_ISSUED', 'HANDED_OVER', 'REPLANTING_MONITORING', 'CLOSED'].includes(p.state);
        const color = isApproved ? '#15803D' : '#B45309';

        if (p.location?.type === 'Polygon' && Array.isArray(p.location.coordinates?.[0])) {
          const latLngs = p.location.coordinates[0].map(([lng, lat]) => [lat, lng]);
          L.polygon(latLngs, { color, fillColor: color, fillOpacity: 0.2, weight: 2 })
            .bindPopup(
              `<strong>${p.orderNumber || p.acknowledgmentNumber || 'Draft File'}</strong><br/>${p.village} (Survey ${p.surveyNumber})<br/>Route: ${p.routeType} · State: ${p.state}<br/>Trees: ${p.totalTrees}`
            )
            .addTo(group);
        } else if (p.location?.type === 'Point' && Array.isArray(p.location.coordinates)) {
          const [lng, lat] = p.location.coordinates;
          L.circleMarker([lat, lng], {
            radius: 8,
            color,
            fillColor: color,
            fillOpacity: 0.65,
            weight: 2,
          })
            .bindPopup(
              `<strong>${p.orderNumber || p.acknowledgmentNumber || 'Draft File'}</strong><br/>${p.village} (Survey ${p.surveyNumber})<br/>Route: ${p.routeType} · State: ${p.state}<br/>Trees: ${p.totalTrees}`
            )
            .addTo(group);
        }
      }
    }

    if (showDevices) {
      for (const d of devices) {
        if (!Array.isArray(d.location?.coordinates)) continue;
        const [lng, lat] = d.location.coordinates;
        const color = d.status === 'ONLINE' ? '#4A5D23' : '#A91101';
        L.circleMarker([lat, lng], {
          radius: 7,
          color: '#FFFFFF',
          fillColor: color,
          fillOpacity: 0.95,
          weight: 2,
        })
          .bindPopup(
            `<strong>Device ${d.deviceId}</strong> (${d.status})<br/>${d.areaName}<br/>Battery: ${d.battery}% · Signal: ${d.signal} dBm<br/>Last seen: ${formatIst(d.lastSeen)} IST`
          )
          .addTo(group);
      }
    }

    if (showAlerts) {
      for (const al of alerts) {
        if (!Array.isArray(al.location?.coordinates)) continue;
        const [lng, lat] = al.location.coordinates;
        const color =
          al.severity === 'HIGH' ? '#A91101' : al.severity === 'MEDIUM' ? '#B45309' : '#4F6258';

        const marker = L.circleMarker([lat, lng], {
          radius: al.status === 'RESOLVED' ? 7 : 11,
          color: '#FFFFFF',
          fillColor: color,
          fillOpacity: al.status === 'RESOLVED' ? 0.55 : 0.9,
          weight: 2.5,
        });

        marker.bindPopup(
          `<strong>${al.alertId} (${al.severity})</strong><br/>${al.areaName}<br/>Status: ${al.status}<br/>${formatIst(al.createdAt)} IST`
        );
        marker.on('click', () => {
          if (onSelectAlert) onSelectAlert(al.alertId);
        });
        marker.addTo(group);
      }
    }
  }, [permits, devices, alerts, showPermits, showDevices, showAlerts, onSelectAlert]);

  return (
    <div className="space-y-4 pb-8 animate-page-enter">
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#4A5D23]">
            Kanniyakumari Geospatial Surveillance (2dsphere)
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#111E15] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#4A5D23]" />
            <span>Permits, Edge Sensors &amp; Live Alerts Map</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-[#4F6258] font-semibold mr-1">
            <Layers className="w-3.5 h-3.5" /> Layers:
          </span>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7F8F5] border border-[#DCE3DD] cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={showPermits}
              onChange={(e) => setShowPermits(e.target.checked)}
              className="accent-[#15803D]"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />
            <span>Permits ({permits.length})</span>
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7F8F5] border border-[#DCE3DD] cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={showDevices}
              onChange={(e) => setShowDevices(e.target.checked)}
              className="accent-[#4A5D23]"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#4A5D23]" />
            <span>Devices ({devices.length})</span>
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7F8F5] border border-[#DCE3DD] cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={showAlerts}
              onChange={(e) => setShowAlerts(e.target.checked)}
              className="accent-[#A91101]"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#A91101]" />
            <span>Alerts ({alerts.length})</span>
          </label>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#DCE3DD] overflow-hidden shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div ref={mapContainerRef} className="w-full h-[420px] sm:h-[560px] z-0" />
      </div>
    </div>
  );
}
