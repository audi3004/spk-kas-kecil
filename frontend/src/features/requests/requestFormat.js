export const money = (v) => {
  const [whole, cents = ''] = String(v).split('.');
  return (
    'Rp ' +
    new Intl.NumberFormat('id-ID').format(BigInt(whole)) +
    ',' +
    cents.padEnd(2, '0')
  );
};
export const date = (v) =>
  v
    ? new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeZone: 'Asia/Jakarta',
      }).format(new Date(v.length === 10 ? v + 'T00:00:00+07:00' : v))
    : '-';
export const timestamp = (v) =>
  v
    ? new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Jakarta',
      }).format(new Date(v)) + ' WIB'
    : '-';
