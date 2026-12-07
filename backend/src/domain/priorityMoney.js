function cents(value) {
  const [whole, decimal = ''] = String(value).split('.');
  return BigInt(whole) * 100n + BigInt(decimal.padEnd(2, '0'));
}
module.exports = { cents };
