import { useRef, useState } from "react";

/**
 * Reusable 3D spatial glass container with optional subtle hover tilt.
 * Automatically disables tilt on mobile/touch viewports for smooth scrolling.
 */
export default function GlassPanel3D({
  children,
  className = "",
  tilt = true,
  maxTilt = 4,
  as: Tag = "div",
  ...rest
}) {
  const ref = useRef(null);
  const [style, setStyle] = useState({});

  const handleMove = (e) => {
    if (!tilt || typeof window === "undefined" || window.innerWidth < 1024 || !ref.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setStyle({
      transform: `perspective(1000px) rotateX(${(-py * maxTilt).toFixed(2)}deg) rotateY(${(px * maxTilt).toFixed(2)}deg) translateZ(4px)`,
    });
  };

  const handleLeave = () => {
    if (!tilt) return;
    setStyle({});
  };

  return (
    <Tag
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={style}
      className={`gjl-spatial-panel transition-transform duration-200 ease-out will-change-transform ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
