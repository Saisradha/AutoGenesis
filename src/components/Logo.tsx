import React from "react";

interface LogoIconProps {
  size?: number | "sm" | "md" | "lg" | "xl";
  className?: string;
}

/**
 * Official AutoGenesis "AG" Logo Icon
 * Renders the exact user-provided original AG logo image file in native pixel-perfect quality.
 */
export function LogoIcon({ size = "md", className = "" }: LogoIconProps) {
  const heights = {
    sm: 24,
    md: 32,
    lg: 42,
    xl: 52,
  };

  const pixelHeight =
    typeof size === "number" ? size : heights[size] || 32;

  return (
    <img
      src="/logo.png"
      alt="AutoGenesis Logo"
      style={{
        height: pixelHeight,
        width: "auto",
        objectFit: "contain",
      }}
      className={`shrink-0 ${className}`}
    />
  );
}

interface AutoGenesisLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  className?: string;
  textClassName?: string;
}

export function AutoGenesisLogo({
  size = "md",
  showText = true,
  className = "",
  textClassName = "",
}: AutoGenesisLogoProps) {
  const textSizes = {
    sm: "text-base",
    md: "text-xl",
    lg: "text-2xl",
    xl: "text-3xl",
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <LogoIcon size={size} />
      {showText && (
        <span
          className={`font-bold tracking-tight text-white ${textSizes[size]} ${textClassName}`}
        >
          AutoGenesis
        </span>
      )}
    </div>
  );
}

export default AutoGenesisLogo;
