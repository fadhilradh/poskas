import type { ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';

import { Button, type ButtonProps } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { THEME } from '@/lib/theme';

/** Button yang nonaktif + tampil spinner selama `loading`. Pasangkan dengan `useAction`. */
export function LoadingButton({
  loading,
  loadingText,
  disabled,
  children,
  variant,
  ...props
}: ButtonProps & { loading: boolean; loadingText?: string; children: ReactNode }) {
  const onPrimary = !variant || variant === 'default' || variant === 'destructive';
  const label = loading && loadingText ? loadingText : children;
  return (
    <Button
      variant={variant}
      disabled={loading || !!disabled}
      aria-busy={loading || undefined}
      accessibilityState={{ disabled: loading || !!disabled, busy: loading }}
      {...props}>
      {loading && (
        <ActivityIndicator size="small" color={onPrimary ? THEME.primaryForeground : THEME.primary} />
      )}
      {typeof label === 'string' ? <Text>{label}</Text> : label}
    </Button>
  );
}
