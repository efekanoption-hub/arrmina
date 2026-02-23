import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Receipt,
  Plus,
  Trash2,
  X,
  Wallet,
  LogOut,
  RefreshCcw,
  Loader2,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  Calendar,
  Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  Chart as ChartJS,
  ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, Title
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import type { Transaction, Invoice } from './types';
import { supabase } from './supabaseClient';
import Auth from './Auth';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, Title);

type View = 'dashboard' | 'transactions' | 'invoices';

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [view, setView] = useState<View>(() => (localStorage.getItem('currentView') as View) || 'dashboard');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [showModal, setShowModal] = useState<'transaction' | 'invoice' | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    localStorage.setItem('currentView', view);
  }, [view]);

  const fetchData = useCallback(async (userId: string) => {
    if (!userId) return;
    setDataLoading(true);
    try {
      const [tRes, iRes] = await Promise.all([
        supabase.from('transactions').select('*').eq('user_id', userId).order('date', { ascending: false }),
        supabase.from('invoices').select('*').eq('user_id', userId).order('date', { ascending: false })
      ]);
      setTransactions(tRes.data || []);
      setInvoices(iRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) fetchData(session.user.id);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) fetchData(session.user.id);
      setAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, [fetchData]);

  // Calculations
  const income = transactions.filter(t => t.type === 'income').reduce((a, b) => a + Number(b.amount || 0), 0);
  const expense = transactions.filter(t => t.type === 'expense').reduce((a, b) => a + Number(b.amount || 0), 0);
  const balance = income - expense;

  const handleAddTransaction = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session?.user) return;
    const f = new FormData(e.currentTarget);
    const amount = Number((f.get('amount') as string).replace(',', '.'));
    const { error } = await supabase.from('transactions').insert([{
      user_id: session.user.id,
      amount,
      type: f.get('type'),
      category: f.get('category'),
      description: f.get('description'),
      date: new Date().toISOString()
    }]);
    if (!error) { fetchData(session.user.id); setShowModal(null); }
  };

  const handleAddInvoice = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session?.user) return;
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.from('invoices').insert([{
      user_id: session.user.id,
      invoice_id: uuidv4().substring(0, 8).toUpperCase(),
      customer_name: f.get('customer'),
      total_amount: Number(f.get('price')),
      status: 'unpaid',
      date: new Date().toISOString()
    }]);
    if (!error) { fetchData(session.user.id); setShowModal(null); }
  };

  const handleDelete = async (table: string, id: string) => {
    if (confirm('Silmek istediğinize emin misiniz?')) {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (!error) fetchData(session.user.id);
    }
  };

  if (authLoading) return <div className="app-wrapper flex-center" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Loader2 className="spin" size={40} color="var(--brand)" /></div>;
  if (!session) return <Auth onSuccess={() => { }} />;

  return (
    <div className="app-wrapper">
      {/* --- Desktop Sidebar --- */}
      <aside className="side-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '3rem' }}>
          <div style={{ background: 'var(--brand)', padding: '8px', borderRadius: '12px' }}><Wallet size={24} color="white" /></div>
          <h2 className="text-gradient" style={{ fontSize: '1.4rem', fontWeight: 800 }}>AkıllıKasa</h2>
        </div>

        <nav style={{ flex: 1 }}>
          <button className={`nav-link ${view === 'dashboard' ? 'active' : ''}`} onClick={() => setView('dashboard')}>
            <LayoutDashboard size={20} /> Pano
          </button>
          <button className={`nav-link ${view === 'transactions' ? 'active' : ''}`} onClick={() => setView('transactions')}>
            <TrendingUp size={20} /> İşlemler
          </button>
          <button className={`nav-link ${view === 'invoices' ? 'active' : ''}`} onClick={() => setView('invoices')}>
            <Receipt size={20} /> Faturalar
          </button>
        </nav>

        <button className="nav-link" style={{ color: 'var(--danger)', marginTop: 'auto' }} onClick={() => supabase.auth.signOut()}>
          <LogOut size={20} /> Çıkış Yap
        </button>
      </aside>

      {/* --- Mobile Bar --- */}
      <nav className="mobile-bar">
        <button className={`m-nav-item ${view === 'dashboard' ? 'active' : ''}`} onClick={() => setView('dashboard')}>
          <LayoutDashboard size={22} /> <span>Pano</span>
        </button>
        <button className={`m-nav-item ${view === 'transactions' ? 'active' : ''}`} onClick={() => setView('transactions')}>
          <TrendingUp size={22} /> <span>İşlemler</span>
        </button>
        <button className={`m-nav-item ${view === 'invoices' ? 'active' : ''}`} onClick={() => setView('invoices')}>
          <Receipt size={22} /> <span>Fatura</span>
        </button>
        <button className="m-nav-item m-logout" onClick={() => supabase.auth.signOut()}>
          <LogOut size={22} /> <span>Çıkış</span>
        </button>
      </nav>

      {/* --- Main Content --- */}
      <main className="content-main">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '3rem' }} className="animate-up">
          <div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '4px' }}>{format(new Date(), 'dd MMMM yyyy, eeee', { locale: tr })}</p>
            <h1 className="title-xl">{view === 'dashboard' ? 'Genel Bakış' : view.toUpperCase()}</h1>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button className="btn btn-ghost" onClick={() => fetchData(session.user.id)}>
              <RefreshCcw size={18} className={dataLoading ? 'spin' : ''} />
            </button>
            <button className="btn btn-brand" onClick={() => setShowModal(view === 'invoices' ? 'invoice' : 'transaction')}>
              <Plus size={20} /> <span className="hide-mobile">Yeni Ekle</span>
            </button>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, x: 20, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -20, scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >

            {view === 'dashboard' && (
              isMobile ? (
                <div className="animate-up">
                  {/* Mobil Header (Profil & Notif) */}
                  <div className="flex-between" style={{ marginBottom: '1.5rem', padding: '0 0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#eee', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '2px solid white' }}>
                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${session.user.id}`} alt="avatar" />
                      </div>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Selam, {session.user.email?.split('@')[0]}</span>
                    </div>
                    <button className="action-icon-bg" style={{ width: 40, height: 40 }}><RefreshCcw size={18} /></button>
                  </div>

                  {/* Mobil Hero (Yellow Card) */}
                  <div className="mobile-hero-card">
                    <p style={{ fontSize: '0.8rem', fontWeight: 700, opacity: 0.6, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '1px' }}>Toplam Bakiye</p>
                    <h2 className="title-lg">₺{balance.toLocaleString('tr-TR')}</h2>
                    <p style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '8px', opacity: 0.8 }}>
                      <span style={{ color: '#34c759' }}>↑ ₺{income.toLocaleString('tr-TR')}</span>
                      <span style={{ margin: '0 8px' }}>•</span>
                      <span style={{ color: '#ff3b30' }}>↓ ₺{expense.toLocaleString('tr-TR')}</span>
                    </p>
                  </div>

                  {/* Mobil Action Grid */}
                  <div className="mobile-action-grid">
                    <div className="action-circle-item" onClick={() => setShowModal('transaction')}>
                      <div className="action-icon-bg"><Plus size={24} /></div>
                      <span>Ekle</span>
                    </div>
                    <div className="action-circle-item" onClick={() => setShowModal('invoice')}>
                      <div className="action-icon-bg"><Receipt size={24} /></div>
                      <span>Fatura</span>
                    </div>
                    <div className="action-circle-item" onClick={() => fetchData(session.user.id)}>
                      <div className="action-icon-bg"><RefreshCcw size={24} /></div>
                      <span>Yenile</span>
                    </div>
                    <div className="action-circle-item" onClick={() => setView('transactions')}>
                      <div className="action-icon-bg"><Layers size={24} /></div>
                      <span>Tümü</span>
                    </div>
                  </div>

                  {/* Mobil Recent List */}
                  <div className="glass-card">
                    <div className="mobile-list-header">
                      <h3 style={{ fontWeight: 800, fontSize: '1.1rem' }}>Son Hareketler</h3>
                      <button style={{ background: 'none', border: 'none', color: '#007aff', fontWeight: 700, fontSize: '0.85rem' }} onClick={() => setView('transactions')}>Tümü</button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {transactions.slice(0, 5).map(t => (
                        <div key={t.id} className="mobile-transaction-item">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                            <div style={{ width: 48, height: 48, borderRadius: '16px', background: '#f2f2f7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {t.type === 'income' ? <ArrowUpRight size={20} color="#34c759" /> : <ArrowDownLeft size={20} color="#ff3b30" />}
                            </div>
                            <div>
                              <p style={{ fontWeight: 700, fontSize: '0.95rem' }}>{t.description}</p>
                              <p style={{ fontSize: '0.75rem', color: '#8e8e93' }}>{t.category}</p>
                            </div>
                          </div>
                          <span style={{ fontWeight: 800, fontSize: '1rem', color: t.type === 'income' ? '#34c759' : '#000' }}>
                            {t.type === 'income' ? '+' : '-'}₺{Number(t.amount).toLocaleString('tr-TR')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.5rem' }}>
                  {/* Stats */}
                  <div className="glass-card" style={{ gridColumn: 'span 4' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>TOPLAM GELİR</span>
                      <TrendingUp size={18} color="var(--success)" />
                    </div>
                    <h2 className="title-lg">₺{income.toLocaleString('tr-TR')}</h2>
                  </div>
                  <div className="glass-card" style={{ gridColumn: 'span 4' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>TOPLAM GİDER</span>
                      <TrendingUp size={18} color="var(--danger)" style={{ transform: 'rotate(180deg)' }} />
                    </div>
                    <h2 className="title-lg">₺{expense.toLocaleString('tr-TR')}</h2>
                  </div>
                  <div className="glass-card" style={{ gridColumn: 'span 4', borderLeft: '4px solid var(--brand)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>CÜZDAN BAKİYE</span>
                      <Wallet size={18} color="var(--brand)" />
                    </div>
                    <h2 className="title-lg" style={{ color: 'var(--brand-light)' }}>₺{balance.toLocaleString('tr-TR')}</h2>
                  </div>

                  {/* Recent Activity */}
                  <div className="glass-card" style={{ gridColumn: 'span 8' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem' }}>
                      <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Son Hareketler</h3>
                      <button className="nav-link" style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => setView('transactions')}>Tümü <ChevronRight size={14} /></button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {transactions.slice(0, 5).map(t => (
                        <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'var(--glass-bright)', borderRadius: '16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <div style={{ padding: '10px', borderRadius: '12px', background: t.type === 'income' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(244, 63, 94, 0.1)' }}>
                              {t.type === 'income' ? <ArrowUpRight size={18} color="var(--success)" /> : <ArrowDownLeft size={18} color="var(--danger)" />}
                            </div>
                            <div>
                              <p style={{ fontWeight: 600, fontSize: '0.95rem' }}>{t.description}</p>
                              <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{t.category} • {format(new Date(t.date), 'HH:mm')}</p>
                            </div>
                          </div>
                          <span style={{ fontWeight: 800, fontSize: '1rem', color: t.type === 'income' ? 'var(--success)' : 'var(--text-pure)' }}>
                            {t.type === 'income' ? '+' : '-'}₺{Number(t.amount).toLocaleString('tr-TR')}
                          </span>
                        </div>
                      ))}
                      {transactions.length === 0 && <p style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-dim)' }}>Henüz bir hareket yok.</p>}
                    </div>
                  </div>

                  {/* Chart/Analysis */}
                  <div className="glass-card" style={{ gridColumn: 'span 4' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '2rem' }}>Analiz</h3>
                    <div style={{ height: '220px', position: 'relative' }}>
                      <Doughnut
                        data={{
                          labels: ['Gelir', 'Gider'],
                          datasets: [{
                            data: [income || 1, expense || 0],
                            backgroundColor: ['#7c3aed', '#f43f5e'],
                            borderWidth: 0,
                            borderRadius: 20,
                            spacing: 12
                          }]
                        }}
                        options={{ maintainAspectRatio: false, cutout: '85%', plugins: { legend: { display: false } } }}
                      />
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 600 }}>KAR ORANI</span>
                        <span style={{ fontSize: '1.5rem', fontWeight: 800 }}>%{income > 0 ? Math.round((balance / income) * 100) : 0}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            )}

            {view === 'transactions' && (
              isMobile ? (
                <div className="animate-up">
                  <div className="mobile-page-header">
                    <h2 className="title-xl">Tüm İşlemler</h2>
                    <p style={{ color: '#8e8e93', fontSize: '0.85rem' }}>Harfama ve gelirlerinizin tam listesi</p>
                  </div>
                  <div className="mobile-data-list">
                    {transactions.map(t => (
                      <div key={t.id} className="transaction-card">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <div style={{ width: 44, height: 44, borderRadius: '14px', background: '#f2f2f7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {t.type === 'income' ? <ArrowUpRight size={18} color="#34c759" /> : <ArrowDownLeft size={18} color="#ff3b30" />}
                          </div>
                          <div>
                            <p style={{ fontWeight: 700, fontSize: '0.95rem' }}>{t.description}</p>
                            <p style={{ fontSize: '0.75rem', color: '#8e8e93' }}>{t.category} • {format(new Date(t.date), 'dd.MM.yy')}</p>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 800, fontSize: '1rem', color: t.type === 'income' ? '#34c759' : '#000' }}>
                            {t.type === 'income' ? '+' : '-'}₺{Number(t.amount).toLocaleString('tr-TR')}
                          </span>
                          <button style={{ background: 'none', border: 'none', padding: '4px' }} onClick={() => handleDelete('transactions', t.id)}>
                            <Trash2 size={16} color="#ff3b30" opacity={0.3} />
                          </button>
                        </div>
                      </div>
                    ))}
                    {transactions.length === 0 && <p style={{ textAlign: 'center', padding: '3rem', color: '#8e8e93' }}>Henüz bir hareket yok.</p>}
                  </div>
                </div>
              ) : (
                <div className="glass-card animate-up" style={{ padding: 0, overflow: 'hidden' }}>
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr><th>Açıklama</th><th>Kategori</th><th>Tarih</th><th>Miktar</th><th></th></tr>
                      </thead>
                      <tbody>
                        {transactions.map(t => (
                          <tr key={t.id}>
                            <td>{t.description}</td>
                            <td><span style={{ fontSize: '0.8rem', padding: '4px 10px', background: 'var(--glass-bright)', borderRadius: '8px', color: 'var(--text-muted)' }}>{t.category}</span></td>
                            <td><div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-dim)' }}><Calendar size={14} /> {format(new Date(t.date), 'dd.MM.yyyy')}</div></td>
                            <td style={{ fontWeight: 800, color: t.type === 'income' ? 'var(--success)' : 'var(--text-pure)' }}>{t.type === 'income' ? '+' : '-'}₺{Number(t.amount || 0).toLocaleString('tr-TR')}</td>
                            <td><button className="btn-ghost" style={{ padding: '8px' }} onClick={() => handleDelete('transactions', t.id)}><Trash2 size={16} color="var(--danger)" /></button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {transactions.length === 0 && <div style={{ padding: '5rem', textAlign: 'center', opacity: 0.3 }}><Layers size={40} style={{ marginBottom: '1rem' }} /> <p>İşlem geçmişi bulunamadı.</p></div>}
                  </div>
                </div>
              )
            )}

            {view === 'invoices' && (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(12, 1fr)', gap: '1.5rem' }}>
                {invoices.map(inv => (
                  <div key={inv.id} className="glass-card animate-up" style={{ gridColumn: isMobile ? 'auto' : 'span 4' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                      <span style={{ fontSize: '0.7rem', color: isMobile ? '#007aff' : 'var(--brand-light)', background: isMobile ? 'rgba(0,122,255,0.05)' : 'rgba(124, 58, 237, 0.1)', padding: '4px 10px', borderRadius: '8px', fontWeight: 700 }}>#{inv.invoice_id}</span>
                      <div style={{ color: inv.status === 'paid' ? '#34c759' : '#ff9500', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
                        {inv.status === 'paid' ? '● Ödendi' : '● Beklemede'}
                      </div>
                    </div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.5rem', color: isMobile ? '#000' : 'inherit' }}>{inv.customer_name}</h3>
                    <p style={{ fontSize: '0.85rem', color: '#8e8e93', marginBottom: '1.5rem' }}>{format(new Date(inv.date || ''), 'dd MMMM yyyy', { locale: tr })}</p>
                    <div style={{ background: isMobile ? '#f2f2f7' : 'var(--bg-app)', padding: '1.25rem', borderRadius: '20px', marginBottom: '1.25rem' }}>
                      <p style={{ fontSize: '0.7rem', color: '#8e8e93', fontWeight: 600 }}>TUTAR</p>
                      <p style={{ fontSize: '1.75rem', fontWeight: 800, color: isMobile ? '#000' : 'var(--text-pure)' }}>₺{Number(inv.total_amount || 0).toLocaleString('tr-TR')}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button className="btn-ghost" style={{ flex: 1, padding: '10px', background: isMobile ? '#f2f2f7' : 'transparent', borderRadius: '12px', border: 'none', fontWeight: 600 }}>Detaylar</button>
                      <button className="btn-ghost" style={{ padding: '10px', color: '#ff3b30' }} onClick={() => handleDelete('invoices', inv.id)}><Trash2 size={16} /></button>
                    </div>
                  </div>
                ))}
                <div className="glass-card flex-center animate-up" style={{ gridColumn: isMobile ? 'auto' : 'span 4', border: isMobile ? '2px dashed #d1d1d6' : '1px dashed var(--border)', background: 'transparent', minHeight: '200px', cursor: 'pointer', opacity: 0.6 }} onClick={() => setShowModal('invoice')}>
                  <div style={{ textAlign: 'center' }}><Plus size={32} style={{ marginBottom: '12px' }} /><p style={{ fontWeight: 600 }}>Yeni Fatura Oluştur</p></div>
                </div>
              </div>
            )}


          </motion.div>
        </AnimatePresence>
      </main>

      {/* --- Modals --- */}
      <AnimatePresence>
        {showModal && (
          <div className="modal-backdrop" onClick={() => setShowModal(null)}>
            <motion.div className="glass-card" style={{ width: '420px', padding: '2.5rem' }} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2.5rem' }}>
                <h2 className="title-lg">{showModal === 'transaction' ? 'Yeni İşlem' : 'Yeni Fatura'}</h2>
                <button className="btn-ghost" style={{ padding: '8px' }} onClick={() => setShowModal(null)}><X size={20} /></button>
              </div>

              {showModal === 'transaction' ? (
                <form onSubmit={handleAddTransaction}>
                  <div style={{ marginBottom: '1.25rem' }}><label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>İşlem Tipi</label><select name="type"><option value="expense">Harcama</option><option value="income">Gelir</option></select></div>
                  <div style={{ marginBottom: '1.25rem' }}><label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Miktar (₺)</label><input name="amount" type="number" step="0.01" required placeholder="0,00" autoFocus /></div>
                  <div style={{ marginBottom: '1.25rem' }}><label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Açıklama</label><input name="description" type="text" required placeholder="Örn: Market harcaması" /></div>
                  <div style={{ marginBottom: '2rem' }}><label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Kategori</label><input name="category" type="text" placeholder="Örn: Gıda" /></div>
                  <button type="submit" className="btn btn-brand" style={{ width: '100%' }}>Kaydet</button>
                </form>
              ) : (
                <form onSubmit={handleAddInvoice}>
                  <div style={{ marginBottom: '1.25rem' }}><label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Müşteri / Kurum Adı</label><input name="customer" type="text" required placeholder="İsim belirtiniz" autoFocus /></div>
                  <div style={{ marginBottom: '2rem' }}><label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Toplam Tutar (₺)</label><input name="price" type="number" step="0.01" required placeholder="0,00" /></div>
                  <button type="submit" className="btn btn-brand" style={{ width: '100%' }}>Fatura Kes</button>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
// CheckCircle2 ve Clock ikonlarını eklemeyi unutmayın
const CheckCircle2 = (props: any) => <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-check-circle-2"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" /><path d="m9 12 2 2 4-4" /></svg>;
const Clock = (props: any) => <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-clock"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>;
