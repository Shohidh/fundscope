import { Card, CardContent, Typography } from '@mui/material';

export function MetricCard({ label, value, foot, accent }: { label: string; value: string; foot?: string; accent?: string }) {
  return <Card className="metric-card"><CardContent sx={{ p: '0 !important' }}><Typography className="metric-label">{label}</Typography><Typography className="metric-value" sx={accent ? { color: accent } : undefined}>{value}</Typography>{foot && <Typography className="metric-foot">{foot}</Typography>}</CardContent></Card>;
}
