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
      color: { dark: '#162A1B', light: '#FFFFFF' },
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
    <div className="inline-flex flex-col items-center bg-white border border-[#DCE3DD] rounded-xl p-2.5 shadow-[0_1px_2px_rgba(15,41,30,0.05)]">
      {src ? (
        <img
          src={src}
          alt={label || 'QR Code'}
          style={{ width: size, height: size }}
          className="rounded-md"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="bg-[#EFF2ED] animate-pulse rounded-md flex items-center justify-center text-[10px] text-[#4F6258]"
        >
          QR...
        </div>
      )}
      {label && (
        <span className="mt-1.5 text-[10px] font-mono font-bold text-[#0F1F18] tracking-tight">
          {label}
        </span>
      )}
    </div>
  );
}
