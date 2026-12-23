import aquaOpsLogo from '../assets/aquaops-logo.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const HEIGHT_CLASS: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-7',
  md: 'h-8',
  lg: 'h-10',
};

export function BrandLogo({ size = 'sm', className = '' }: BrandLogoProps) {
  return (
    <img
      src={aquaOpsLogo}
      alt="AquaOps"
      className={`${HEIGHT_CLASS[size]} w-auto object-contain select-none ${className}`}
      draggable={false}
    />
  );
}
