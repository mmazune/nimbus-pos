/**
 * T15 phase 1 (a): the venue's own stock mode (OrgSettings.stockAvailabilityMode) changed.
 * Every menu item that follows the venue's mode is evaluated again, so ITEM_SOLD_OUT and
 * ITEM_LOW are raised or cleared at once, exactly as a per-item mode change does.
 */
export const VENUE_STOCK_MODE_CHANGED = 'stock.venue-mode.changed';

export interface VenueStockModeChangedEvent {
  orgId: string;
  from: string | null;
  to: string;
}
