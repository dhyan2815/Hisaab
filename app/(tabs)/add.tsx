import { router } from 'expo-router';
import { useEffect } from 'react';
import { useAddSheet } from '../../src/components/AddSheet';

// The center tab's button opens the Add sheet and never navigates here. Only the widget's
// "+ Add" deep link (hisaab://add) lands here: open the sheet over Home.
export default function AddRoute() {
  const { openAddSheet } = useAddSheet();
  useEffect(() => {
    router.replace('/');
    openAddSheet();
  }, [openAddSheet]);
  return null;
}
