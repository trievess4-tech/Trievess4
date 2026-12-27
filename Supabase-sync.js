/**
 * supabase-sync.js
 * Sinkronisasi data Stock Material Packing (9 Tab Lengkap) ke Supabase
 * Project URL: https://prsrxcztfeukwcpwgoka.supabase.co
 *
 * Cara pakai:
 * 1. Tambahkan CDN Supabase & file ini di dalam <head> HTML (sebelum <script> utama):
 *    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
 *    <script src="supabase-sync.js"></script>
 * 2. Isi SUPABASE_ANON_KEY dengan anon/publishable key dari:
 *    Supabase Dashboard -> Project Settings -> API
 */

(function () {
  'use strict';

  const SUPABASE_URL = 'https://prsrxcztfeukwcpwgoka.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_CW1t-EbweoWeLDKunmZ_OA_Squrl0Q7';

  if (typeof window.supabase === 'undefined') {
    console.warn('[SupabaseSync] CDN @supabase/supabase-js belum dimuat.');
    return;
  }

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  /**
   * Wrapper sederhana yang otomatis dipakai oleh APP_CONFIG.remoteApi
   * di file "Stock Material Packing — 9 Tab Lengkap (1).html".
   */
  const SupabaseSync = {
    client: sb,

    // ================= 1. USERS & HAK AKSES =================
    async users(action, payload) {
      if (action === 'list') {
        const { data, error } = await sb.from('app_users').select('*').order('created_at', { ascending: true });
        if (error) throw error;
        return data.map(u => ({
          username: u.username,
          password: u.password,
          role: u.role,
          pagePerms: u.page_perms || {}
        }));
      }
      if (action === 'create') {
        const { error } = await sb.from('app_users').upsert({
          username: payload.username,
          password: payload.password,
          role: payload.role,
          page_perms: payload.pagePerms || {}
        }, { onConflict: 'username' });
        if (error) throw error;
      }
      if (action === 'update_role') {
        const { error } = await sb.from('app_users')
          .update({ role: payload.role, page_perms: payload.pagePerms || {}, updated_at: new Date().toISOString() })
          .eq('username', payload.username);
        if (error) throw error;
      }
      if (action === 'update_perms') {
        const { error } = await sb.from('app_users')
          .update({ page_perms: payload.pagePerms || {}, updated_at: new Date().toISOString() })
          .eq('username', payload.username);
        if (error) throw error;
      }
      if (action === 'update_password') {
        const { error } = await sb.from('app_users')
          .update({ password: payload.password, updated_at: new Date().toISOString() })
          .eq('username', payload.username);
        if (error) throw error;
      }
      if (action === 'delete') {
        const { error } = await sb.from('app_users').delete().eq('username', payload.username);
        if (error) throw error;
      }
    },

    // ================= 2. METADATA HEADER =================
    async saveMeta(tabId, subtabId, sheetDate, meta) {
      const { error } = await sb.from('sheet_meta').upsert({
        tab_id: tabId,
        subtab_id: subtabId || '',
        sheet_date: sheetDate || '',
        tanggal: meta.tanggal || '',
        area: meta.area || '',
        line: meta.line || '',
        dok_no: meta.dokNo || 'FRM.PACK.09.03 (Rev. 08)',
        updated_at: new Date().toISOString()
      }, { onConflict: 'tab_id,subtab_id,sheet_date' });
      if (error) console.error('[SupabaseSync] saveMeta error:', error.message);
    },

    async loadMeta(tabId, subtabId, sheetDate) {
      const { data, error } = await sb.from('sheet_meta')
        .select('*')
        .eq('tab_id', tabId)
        .eq('subtab_id', subtabId || '')
        .eq('sheet_date', sheetDate || '')
        .maybeSingle();
      if (error) { console.error('[SupabaseSync] loadMeta error:', error.message); return null; }
      if (!data) return null;
      return { tanggal: data.tanggal, area: data.area, line: data.line, dokNo: data.dok_no };
    },

    // ================= 3. TAB 1-3: PACKING (Domestik / Ekspor / Salinan 3) =================
    async savePacking(tabId, sheetDate, products) {
      const rows = (products || []).map((p, idx) => ({
        id: p.id,
        tab_id: tabId,
        sheet_date: sheetDate,
        nama: p.nama || '',
        kode: p.kode || '',
        selesai: !!p.selesai,
        rows: p.rows || [],
        sort_order: idx,
        updated_at: new Date().toISOString()
      }));
      if (rows.length > 0) {
        const { error } = await sb.from('packing_products').upsert(rows, { onConflict: 'id' });
        if (error) console.error('[SupabaseSync] savePacking error:', error.message);
      }
    },

    async loadPacking(tabId, sheetDate) {
      const { data, error } = await sb.from('packing_products')
        .select('*')
        .eq('tab_id', tabId)
        .eq('sheet_date', sheetDate)
        .order('sort_order', { ascending: true });
      if (error) { console.error('[SupabaseSync] loadPacking error:', error.message); return null; }
      return (data || []).map(r => ({
        id: r.id, nama: r.nama, kode: r.kode, selesai: !!r.selesai, rows: r.rows || []
      }));
    },

    // ================= 4. TAB 4: STOCK ROLL =================
    async saveStockRoll(sheetDate, rows) {
      const payload = (rows || []).map((r, idx) => ({
        id: r.id,
        sheet_date: sheetDate,
        inventory: r.inventory || '',
        item: r.item || '',
        gramasi: r.gramasi || '',
        c1_l6: r.c1_l6 || '', c1_l7: r.c1_l7 || '', c1_m: r.c1_m || '',
        c2_l6: r.c2_l6 || '', c2_l7: r.c2_l7 || '', c2_m: r.c2_m || '',
        c3_l6: r.c3_l6 || '', c3_l7: r.c3_l7 || '', c3_m: r.c3_m || '',
        c4_l6: r.c4_l6 || '', c4_l7: r.c4_l7 || '',
        sort_order: idx,
        updated_at: new Date().toISOString()
      }));
      if (payload.length > 0) {
        const { error } = await sb.from('stock_roll').upsert(payload, { onConflict: 'id' });
        if (error) console.error('[SupabaseSync] saveStockRoll error:', error.message);
      }
    },

    async loadStockRoll(sheetDate) {
      const { data, error } = await sb.from('stock_roll')
        .select('*')
        .eq('sheet_date', sheetDate)
        .order('sort_order', { ascending: true });
      if (error) { console.error('[SupabaseSync] loadStockRoll error:', error.message); return null; }
      return data || [];
    },

    // ================= 5. TAB 5: STOCK STICKER =================
    async saveStockSticker(sheetDate, rows) {
      const payload = (rows || []).map((r, idx) => ({
        id: r.id,
        sheet_date: sheetDate,
        inventory: r.inventory || '',
        item: r.item || '',
        awal1: r.awal1 || '',
        s1: r.s1 || { m: '', p: '', r: '' },
        s2: r.s2 || { m: '', p: '', r: '' },
        s3: r.s3 || { m: '', p: '', r: '' },
        sort_order: idx,
        updated_at: new Date().toISOString()
      }));
      if (payload.length > 0) {
        const { error } = await sb.from('stock_sticker').upsert(payload, { onConflict: 'id' });
        if (error) console.error('[SupabaseSync] saveStockSticker error:', error.message);
      }
    },

    async loadStockSticker(sheetDate) {
      const { data, error } = await sb.from('stock_sticker')
        .select('*')
        .eq('sheet_date', sheetDate)
        .order('sort_order', { ascending: true });
      if (error) { console.error('[SupabaseSync] loadStockSticker error:', error.message); return null; }
      return data || [];
    },

    // ================= 6. TAB 6: RUMUS ROLL =================
    async saveRumusRoll(rows) {
      const payload = (rows || []).map((r, idx) => ({
        id: r.id,
        inventory: r.inventory || '',
        item: r.item || '',
        panjang: r.panjang || '',
        eye_mark: r.eyeMark || '',
        gramasi: r.gramasi || '',
        sort_order: idx,
        updated_at: new Date().toISOString()
      }));
      if (payload.length > 0) {
        const { error } = await sb.from('rumus_roll').upsert(payload, { onConflict: 'id' });
        if (error) console.error('[SupabaseSync] saveRumusRoll error:', error.message);
      }
    },

    async loadRumusRoll() {
      const { data, error } = await sb.from('rumus_roll').select('*').order('sort_order', { ascending: true });
      if (error) { console.error('[SupabaseSync] loadRumusRoll error:', error.message); return null; }
      return (data || []).map(r => ({
        id: r.id, inventory: r.inventory, item: r.item, panjang: r.panjang, eyeMark: r.eye_mark, gramasi: r.gramasi
      }));
    },

    // ================= 7. TAB 7: STOCK OPNAME =================
    async saveStockOpname(areaId, sheetDate, rows) {
      const payload = (rows || []).map((r, idx) => ({
        id: r.id,
        area_id: areaId,
        sheet_date: sheetDate,
        produk: r.produk || '',
        inventory: r.inventory || '',
        item: r.item || '',
        c1: r.c1 || '', c2: r.c2 || '', c3: r.c3 || '',
        c4: r.c4 || '', c5: r.c5 || '', c6: r.c6 || '', c7: r.c7 || '',
        sort_order: idx,
        updated_at: new Date().toISOString()
      }));
      if (payload.length > 0) {
        const { error } = await sb.from('stock_opname').upsert(payload, { onConflict: 'id' });
        if (error) console.error('[SupabaseSync] saveStockOpname error:', error.message);
      }
    },

    async loadStockOpname(areaId, sheetDate) {
      const { data, error } = await sb.from('stock_opname')
        .select('*')
        .eq('area_id', areaId)
        .eq('sheet_date', sheetDate)
        .order('sort_order', { ascending: true });
      if (error) { console.error('[SupabaseSync] loadStockOpname error:', error.message); return null; }
      return data || [];
    },

    // ================= 8. TAB 8: PLANING =================
    async savePlaningSubtabs(subtabs) {
      const payload = (subtabs || []).map((s, idx) => ({
        id: s.id, name: s.name, sort_order: idx
      }));
      if (payload.length > 0) {
        const { error } = await sb.from('planing_subtabs').upsert(payload, { onConflict: 'id' });
        if (error) console.error('[SupabaseSync] savePlaningSubtabs error:', error.message);
      }
    },

    async savePlaningRows(subtabId, rows) {
      const payload = (rows || []).map((r, idx) => ({
        id: r.id,
        subtab_id: subtabId,
        npn: r.npn || '',
        no_psdd: r.noPsdd || '',
        item: r.item || '',
        dom_of: r.domOf || '',
        box: r.box || '',
        kg: r.kg || '',
        pp: r.pp || '',
        vb: r.vb || '',
        m_bag: r.mBag || '',
        partisi: r.partisi || '',
        t_partisi: r.tPartisi || '',
        sticker1: r.sticker1 || '',
        t_sticker1: r.tSticker1 || '',
        sticker2: r.sticker2 || '',
        t_sticker2: r.tSticker2 || '',
        sticker3: r.sticker3 || '',
        t_sticker3: r.tSticker3 || '',
        blister: r.blister || '',
        srink: r.srink || '',
        selesai: !!r.selesai,
        sort_order: idx,
        updated_at: new Date().toISOString()
      }));
      if (payload.length > 0) {
        const { error } = await sb.from('planing_rows').upsert(payload, { onConflict: 'id' });
        if (error) console.error('[SupabaseSync] savePlaningRows error:', error.message);
      }
    },

    async loadPlaningRows(subtabId) {
      const { data, error } = await sb.from('planing_rows')
        .select('*')
        .eq('subtab_id', subtabId)
        .order('sort_order', { ascending: true });
      if (error) { console.error('[SupabaseSync] loadPlaningRows error:', error.message); return null; }
      return (data || []).map(r => ({
        id: r.id, npn: r.npn, noPsdd: r.no_psdd, item: r.item, domOf: r.dom_of,
        box: r.box, kg: r.kg, pp: r.pp, vb: r.vb, mBag: r.m_bag,
        partisi: r.partisi, tPartisi: r.t_partisi,
        sticker1: r.sticker1, tSticker1: r.t_sticker1,
        sticker2: r.sticker2, tSticker2: r.t_sticker2,
        sticker3: r.sticker3, tSticker3: r.t_sticker3,
        blister: r.blister, srink: r.srink, selesai: !!r.selesai
      }));
    },

    // ================= 9. TAB 9: DATABASE MASTER =================
    async saveDatabase(rows) {
      const payload = (rows || []).map((r, idx) => ({
        id: r.id,
        inventory: r.inventory || '',
        nama_item: r.namaItem || '',
        sort_order: idx,
        updated_at: new Date().toISOString()
      }));
      if (payload.length > 0) {
        const { error } = await sb.from('master_database').upsert(payload, { onConflict: 'id' });
        if (error) console.error('[SupabaseSync] saveDatabase error:', error.message);
      }
    },

    async loadDatabase() {
      const { data, error } = await sb.from('master_database').select('*').order('sort_order', { ascending: true });
      if (error) { console.error('[SupabaseSync] loadDatabase error:', error.message); return null; }
      return (data || []).map(r => ({
        id: r.id, inventory: r.inventory, namaItem: r.nama_item
      }));
    }
  };

  window.SupabaseSync = SupabaseSync;
  window.APP_CONFIG = window.APP_CONFIG || {};
  window.APP_CONFIG.remoteApi = {
    users: (action, payload) => SupabaseSync.users(action, payload)
  };
})();