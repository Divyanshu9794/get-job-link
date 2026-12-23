import { useRef, useState } from "react";

/**
 * Lightweight 3D hover-tilt & depth wrapper for JobCard items across
 * search, listing, category, and recommendation pages.
 */
export default function FloatingJobCard3D({ children, className = "" }) {
  const ref = useRef(null);
  const [transform, setTransform] = useState("");

  const handleMove = (e) => {
    if (typeof window === "undefined" || window.innerWidth < 1024 || !ref.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTransform(
      `perspective(1100px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(px * 4.5).toFixed(2)}deg) translateY(-2px)`
    );
  };

  const handleLeave = () => {
    setTransform("");
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={transform ? { transform } : undefined}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}
