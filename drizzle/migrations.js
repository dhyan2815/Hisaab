// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_initial_schema.sql';
import m0001 from './0001_profile.sql';
import m0002 from './0002_payment_mode_pot.sql';
import m0003 from './0003_settings_pots_enabled.sql';
import m0004 from './0004_transfers.sql';
import m0005 from './0005_pot_opening_balances.sql';
import m0006 from './0006_hidden_to_deleted.sql';
import m0007 from './0007_whole_rupees.sql';
import m0008 from './0008_settings_hidden_notes.sql';
import m0009 from './0009_nudge_tables.sql';
import m0010 from './0010_drop_transfers.sql';
import m0011 from './0011_entries_newest_idx.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011
    }
  }
  