import { BUSINESS_CONTACT } from '../data/contact';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 w-auto',
  md: 'h-11 w-auto',
  lg: 'h-16 w-auto',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  return (
    <span
      className={`inline-flex items-center rounded-md bg-white px-1.5 py-0.5 shrink-0 ${className}`}
    >
      <img
        src={BUSINESS_CONTACT.logoUrl}
        alt={`${BUSINESS_CONTACT.brandName} — ${BUSINESS_CONTACT.tagline}`}
        className={`${SIZE_CLASSES[size]} object-contain block`}
      />
    </span>
  );
}
