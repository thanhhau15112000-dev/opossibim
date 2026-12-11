import './ui.css';

export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  name: string;
  initials?: string;
  size?: AvatarSize;
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Circular monogram avatar for student and staff rows.
 */
export function Avatar({ name, initials, size = 'md', className = '' }: AvatarProps) {
  const label = initials ?? getInitials(name);
  return (
    <span className={`ui-avatar ui-avatar--${size} ${className}`.trim()} aria-label={name}>
      {label}
    </span>
  );
}
