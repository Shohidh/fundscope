import { Box, Typography } from '@mui/material';

export function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: React.ReactNode }) {
  return <Box className="section-head" sx={{ mb: 3 }}><Box><Typography className="eyebrow">{eyebrow}</Typography><Typography component="h1" className="page-title" sx={{ mt: .55 }}>{title}</Typography>{subtitle && <Typography className="page-subtitle">{subtitle}</Typography>}</Box>{action}</Box>;
}
