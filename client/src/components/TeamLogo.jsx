import React from 'react';

export default function TeamLogo({ team, size = 'md', glowing = false, className = '' }) {
  const sizes = {
    xs: 'h-7 w-7 text-[10px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-12 w-12 text-sm',
    lg: 'h-16 w-16 text-lg',
    xl: 'h-24 w-24 text-2xl',
  };

  const color = team?.color || '#eab308';
  const shortName = team?.short_name || `T${team?.slot || ''}`;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-stadium-950/90 font-display font-bold tracking-wider transition-all duration-300 ${
        sizes[size] || sizes.md
      } ${className}`}
      style={{
        borderColor: color,
        boxShadow: glowing
          ? `0 0 24px ${color}88, inset 0 0 12px ${color}44`
          : `0 0 12px ${color}33`,
      }}
    >
      {team?.logo_url ? (
        <img
          src={team.logo_url}
          alt={team.name}
          className="h-full w-full bg-black object-contain p-1"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center leading-none"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${color}44, #070d1f 80%)`,
            color: '#fff',
          }}
        >
          <span className="drop-shadow">{shortName}</span>
        </div>
      )}
    </div>
  );
}
