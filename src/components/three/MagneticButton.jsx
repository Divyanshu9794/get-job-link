import { useRef, useState } from "react";

/**
 * Magnetic glowing CTA button with subtle cursor-tracking pull on desktop.
 * Preserves full native button/link semantics and keyboard accessibility.
 */
export default function MagneticButton({
  children,
  className = "",
  as: Tag = "button",
  strength = 0.22,
  ...rest
}) {
  const ref = useRef(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e) => {
    if (typeof window === "undefined" || window.innerWidth < 1024 || !ref.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x: Number(dx.toFixed(1)), y: Number(dy.toFixed(1)) });
  };

  const handleLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  return (
    <Tag
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={
        offset.x || offset.y
          ? { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }
          : undefined
      }
      className={`gjl-magnetic-btn transition-transform duration-200 ease-out will-change-transform ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
