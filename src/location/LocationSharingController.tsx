import React from 'react';
import { useActiveOrders } from '../hooks/useDelivery';
import { useLocationSharing } from './useLocationSharing';

/** Mounted while signed in: shares GPS whenever the rider has an active order. */
export const LocationSharingController: React.FC = () => {
  const active = useActiveOrders();
  useLocationSharing((active.data?.length ?? 0) > 0);
  return null;
};
