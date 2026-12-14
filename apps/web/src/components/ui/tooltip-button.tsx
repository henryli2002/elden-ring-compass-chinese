import { t } from '@/i18n/text';
import type { ComponentProps } from 'react';
import { Button } from './button';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

export function TooltipButton({
  tooltip,
  ...props
}: ComponentProps<typeof Button> & { tooltip: string }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button {...props} />} />
      <TooltipContent sideOffset={8}>{t(tooltip)}</TooltipContent>
    </Tooltip>
  );
}
