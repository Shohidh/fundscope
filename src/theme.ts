import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    mode: 'dark', primary: { main: '#9bc6b3' }, secondary: { main: '#c3a7e6' }, background: { default: '#0b0f14', paper: '#111820' },
    text: { primary: '#edf2f5', secondary: '#87939d' }, success: { main: '#70d1a0' }, error: { main: '#f08080' }, divider: 'rgba(180, 200, 215, .11)',
  },
  typography: { fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', h1: { fontWeight: 650, letterSpacing: '-.045em' }, h2: { fontWeight: 650, letterSpacing: '-.035em' }, h3: { fontWeight: 620, letterSpacing: '-.025em' }, h4: { fontWeight: 620 }, h5: { fontWeight: 600 }, button: { textTransform: 'none', fontWeight: 600 } },
  shape: { borderRadius: 12 },
  components: {
    MuiCard: { styleOverrides: { root: { backgroundImage: 'none', border: '1px solid rgba(180, 200, 215, .10)', boxShadow: '0 12px 32px rgba(0,0,0,.12)' } } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiButton: { styleOverrides: { root: { borderRadius: 9 } } },
    MuiTableCell: { styleOverrides: { root: { borderColor: 'rgba(180, 200, 215, .10)' }, head: { color: '#87939d', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em' } } },
  },
});
