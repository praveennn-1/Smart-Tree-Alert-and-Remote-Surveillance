import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function QrCodeBox({ value, size = 128, label }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let active = true;
    const payload = typeof value === 'string' ? value : JSON.stringify(value);
    QRCode.toDataURL(payload, {
      width: size * 2,
      margin: 1,
      color: { dark: '#1E281B', light: '#FBF9F4' },
    })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div className="inline-flex flex-col items-center bg-[#FBF9F4] border border-[#D4CBB6] rounded-lg p-2 shadow-xs">
      {src ? (
        <img
          src={src}
          alt={label || 'QR Code'}
          style={{ width: size, height: size }}
          className="rounded"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="bg-[#EAE3D2] animate-pulse rounded flex items-center justify-center text-[10px] text-[#3B492C]"
        >
          QR...
        </div>
      )}
      {label && (
        <span className="mt-1 text-[10px] font-mono font-semibold text-[#1E281B] tracking-tight">
          {label}
        </span>
      )}
    </div>
  );
}
