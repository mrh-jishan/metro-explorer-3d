export interface CostRouteOption { name: string; to: string; price: number; mins: number; tag?: string; note: string }
export interface CostRoute { title: string; options: CostRouteOption[] }
export interface CostStyle { label: string; hotel: number; food: number; transit: number; sights: number; desc: string }

export interface CostGuide {
  currency: string;
  symbol: string;
  /** Default local-currency units per US dollar (editable in the UI). */
  perUsd: number;
  routes: CostRoute[];
  styles: Record<'budget' | 'mid' | 'premium', CostStyle>;
  airports: { id: string; name: string; oneWay: Record<'budget' | 'mid' | 'premium', number> }[];
  extras: { id: string; label: string; price: number; defaultOn: boolean }[];
}
