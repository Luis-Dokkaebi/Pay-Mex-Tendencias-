import { describe, expect, it } from 'vitest';
import { clientKey, currentClient } from './client';

describe('aislamiento por cliente', () => {
  it('usa el cliente válido de ?cliente=', () => {
    expect(currentClient('?cliente=Tienda-Norte')).toBe('tienda-norte');
  });
  it('rechaza valores inválidos y usa "demo"', () => {
    expect(currentClient('?cliente=../../x')).toBe('demo');
    expect(currentClient('?cliente=' + 'a'.repeat(40))).toBe('demo');
    expect(currentClient('')).toBe('demo');
  });
  it('las claves de dos clientes nunca coinciden', () => {
    expect(clientKey('paymex.state.v1', 'a')).not.toBe(clientKey('paymex.state.v1', 'b'));
  });
});
