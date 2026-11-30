import React, { useState, useEffect, useMemo } from 'react';
import {
  Car, Wrench, Calendar, TrendingUp, TrendingDown,
  Eye, EyeOff, LogOut, Share2, Copy, Check,
  Smartphone, Trash2, FileText, ExternalLink, Download, MessageCircle
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore, doc, getDoc, setDoc, collection,
  onSnapshot, addDoc, deleteDoc, query, where
} from 'firebase/firestore';

// Configuração oficial do seu projeto Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBwPkfJDVv2sJXv6rNhK6yoxmc6KTyEsFw",
  authDomain: "drivercontrolpro-76948.firebaseapp.com",
  projectId: "drivercontrolpro-76948",
  storageBucket: "drivercontrolpro-76948.firebasestorage.app",
  messagingSenderId: "427973873988",
  appId: "1:427973873988:web:f7340525df33838d918711",
  measurementId: "G-N07K054PHB"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Logos das plataformas
const PlatformBadge = ({ platform }) => {
  if (platform === 'Uber') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black border border-white/40 text-white text-xs font-extrabold tracking-wide">
        <span className="w-2 h-2 rounded-full bg-white" /> UBER
      </span>
    );
  }
  if (platform === '99') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FFCC00] text-black text-xs font-black tracking-wide">
        99
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#00FF66]/15 border border-[#00FF66]/50 text-[#00FF66] text-xs font-bold">
      <Car size={12} /> PARTICULAR
    </span>
  );
};

export default function App() {
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  // Estados de Login / Cadastro
  const [authMode, setAuthMode] = useState('login');
  const [nickname, setNickname] = useState('');
  const [driverName, setDriverName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Estados do Painel
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reportMonth, setReportMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [showShareModal, setShowShareModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState('');

  // Dados Financeiros
  const [transactions, setTransactions] = useState([]);
  const [maintenances, setMaintenances] = useState([]);

  // Formulários de Lançamento
  const [platform, setPlatform] = useState('Uber');
  const [earnAmount, setEarnAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Recarga Elétrica');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');

  // Formulário de Manutenção Parcelada
  const [maintDesc, setMaintDesc] = useState('');
  const [maintTotal, setMaintTotal] = useState('');
  const [maintInstallments, setMaintInstallments] = useState('');
  const [maintStartMonth, setMaintStartMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  // Carrega script de geração de PDF (html2pdf) dinamicamente
  useEffect(() => {
    if (!document.getElementById('html2pdf-script')) {
      const script = document.createElement('script');
      script.id = 'html2pdf-script';
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  // Inicializa sessão anônima no Firebase e restaura login salvo
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setFirebaseReady(true);
        const savedSession = localStorage.getItem('drivecontrol_session_v1');
        if (savedSession) {
          try {
            setCurrentUser(JSON.parse(savedSession));
          } catch {
            localStorage.removeItem('drivecontrol_session_v1');
          }
        }
      } else {
        await signInAnonymously(auth);
      }
    });
    return () => unsub();
  }, []);

  // Sincronização em tempo real na nuvem para o usuário logado
  useEffect(() => {
    if (!firebaseReady || !currentUser?.nickname) return;

    const qTrans = query(
      collection(db, 'transactions'),
      where('owner', '==', currentUser.nickname)
    );
    const unsubTrans = onSnapshot(qTrans, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setTransactions(list);
    });

    const qMaint = query(
      collection(db, 'maintenances'),
      where('owner', '==', currentUser.nickname)
    );
    const unsubMaint = onSnapshot(qMaint, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setMaintenances(list);
    });

    return () => {
      unsubTrans();
      unsubMaint();
    };
  }, [firebaseReady, currentUser]);

  // Autenticação por Apelido Único + Senha
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const cleanNick = nickname.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');

    if (cleanNick.length < 3) {
      setAuthError('O apelido deve ter pelo menos 3 caracteres.');
      return;
    }
    if (password.length < 6) {
      setAuthError('A senha deve ter no mínimo 6 dígitos.');
      return;
    }

    setAuthLoading(true);
    try {
      const userRef = doc(db, 'driver_accounts', cleanNick);
      const userSnap = await getDoc(userRef);

      if (authMode === 'register') {
        if (userSnap.exists()) {
          setAuthError('Este apelido já está em uso. Escolha outro.');
          setAuthLoading(false);
          return;
        }
        const newAccount = {
          nickname: cleanNick,
          name: driverName.trim() || cleanNick,
          password,
          createdAt: Date.now()
        };
        await setDoc(userRef, newAccount);
        const sessionData = { nickname: cleanNick, name: newAccount.name };
        localStorage.setItem('drivecontrol_session_v1', JSON.stringify(sessionData));
        setCurrentUser(sessionData);
      } else {
        if (!userSnap.exists()) {
          setAuthError('Apelido não encontrado. Verifique ou crie uma conta.');
          setAuthLoading(false);
          return;
        }
        const data = userSnap.data();
        if (data.password !== password) {
          setAuthError('Senha incorreta.');
          setAuthLoading(false);
          return;
        }
        const sessionData = { nickname: cleanNick, name: data.name || cleanNick };
        localStorage.setItem('drivecontrol_session_v1', JSON.stringify(sessionData));
        setCurrentUser(sessionData);
      }
    } catch (err) {
      setAuthError('Erro ao conectar na nuvem. Verifique sua internet.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('drivecontrol_session_v1');
    setCurrentUser(null);
    setNickname('');
    setDriverName('');
    setPassword('');
    setAuthError('');
  };

  // Totais Diários e Mensais (aba principal)
  const selectedMonth = selectedDate.slice(0, 7);
  const activeMonthMaintenances = useMemo(() => {
    const [selY, selM] = selectedMonth.split('-').map(Number);
    const selIndex = selY * 12 + (selM - 1);

    return maintenances
      .map((m) => {
        const [startY, startM] = m.startMonth.split('-').map(Number);
        const startIndex = startY * 12 + (startM - 1);
        const diff = selIndex - startIndex;
        if (diff >= 0 && diff < m.installments) {
          return { ...m, currentInstallment: diff + 1 };
        }
        return null;
      })
      .filter(Boolean);
  }, [maintenances, selectedMonth]);

  const summary = useMemo(() => {
    const dayItems = transactions.filter((t) => t.date === selectedDate);
    const monthItems = transactions.filter((t) => t.date.startsWith(selectedMonth));

    const dayIncome = dayItems.filter((t) => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
    const dayExpense = dayItems.filter((t) => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);

    const monthIncome = monthItems.filter((t) => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
    const monthOperationalExpense = monthItems.filter((t) => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
    const monthMaintExpense = activeMonthMaintenances.reduce((acc, m) => acc + m.installmentValue, 0);
    const monthTotalExpense = monthOperationalExpense + monthMaintExpense;

    return {
      dayIncome,
      dayExpense,
      dayNet: dayIncome - dayExpense,
      monthIncome,
      monthTotalExpense,
      monthMaintExpense,
      monthNet: monthIncome - monthTotalExpense,
      dayItems
    };
  }, [transactions, selectedDate, selectedMonth, activeMonthMaintenances]);

  // Preenche automaticamente o campo de ganho caso já exista lançamento na data selecionada para a plataforma ativa
  useEffect(() => {
    const existingEarn = transactions.find(
      (t) => t.date === selectedDate && t.type === 'income' && t.platform === platform
    );
    if (existingEarn) {
      setEarnAmount(existingEarn.amount.toString());
    } else {
      setEarnAmount('');
    }
  }, [selectedDate, platform, transactions]);

  // Adicionar ou Atualizar Entrada (Corrida) para a data selecionada
  const handleAddEarning = async (e) => {
    e.preventDefault();
    const val = parseFloat(earnAmount.replace(',', '.'));
    if (!val || val <= 0) return;

    // Verifica se já existe um registro para a mesma data e plataforma para atualizar ou criar novo
    const existing = transactions.find(
      (t) => t.date === selectedDate && t.type === 'income' && t.platform === platform
    );

    if (existing) {
      // Atualiza o registro existente para evitar duplicar e refletir a edição na data
      await deleteDoc(doc(db, 'transactions', existing.id));
    }

    await addDoc(collection(db, 'transactions'), {
      owner: currentUser.nickname,
      date: selectedDate,
      type: 'income',
      platform,
      description: `Corrida ${platform}`,
      amount: val,
      createdAt: Date.now()
    });

    notify(`Ganho de R$ ${val.toFixed(2)} (${platform}) atualizado para ${selectedDate.split('-').reverse().join('/')}!`);
  };

  // Adicionar Gasto Diário
  const handleAddExpense = async (e) => {
    e.preventDefault();
    const val = parseFloat(expenseAmount.replace(',', '.'));
    if (!val || val <= 0) return;

    await addDoc(collection(db, 'transactions'), {
      owner: currentUser.nickname,
      date: selectedDate,
      type: 'expense',
      category: expenseCategory,
      description: expenseDesc.trim() || expenseCategory,
      amount: val,
      createdAt: Date.now()
    });
    setExpenseDesc('');
    setExpenseAmount('');
    notify(`Gasto de R$ ${val.toFixed(2)} registrado!`);
  };

  // Adicionar Manutenção Parcelada
  const handleAddMaintenance = async (e) => {
    e.preventDefault();
    const total = parseFloat(maintTotal.replace(',', '.'));
    const count = parseInt(maintInstallments, 10);
    if (!total || total <= 0 || !count || count < 1) return;

    const installmentValue = Number((total / count).toFixed(2));
    await addDoc(collection(db, 'maintenances'), {
      owner: currentUser.nickname,
      description: maintDesc.trim() || 'Manutenção Veicular',
      totalAmount: total,
      installments: count,
      installmentValue,
      startMonth: maintStartMonth,
      createdAt: Date.now()
    });

    setMaintDesc('');
    setMaintTotal('');
    setMaintInstallments('');
    notify(`Manutenção parcelada em ${count}x de R$ ${installmentValue.toFixed(2)}!`);
  };

  // Dados consolidados para o Relatório Mensal selecionado
  const reportData = useMemo(() => {
    const monthItems = transactions.filter((t) => t.date.startsWith(reportMonth));
    const maintList = activeMonthMaintenances;

    const uberIncome = monthItems.filter((t) => t.type === 'income' && t.platform === 'Uber').reduce((acc, t) => acc + t.amount, 0);
    const app99Income = monthItems.filter((t) => t.type === 'income' && t.platform === '99').reduce((acc, t) => acc + t.amount, 0);
    const partIncome = monthItems.filter((t) => t.type === 'income' && t.platform === 'Particular').reduce((acc, t) => acc + t.amount, 0);
    const totalIncome = uberIncome + app99Income + partIncome;

    const operationalExpense = monthItems.filter((t) => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
    const maintExpense = maintList.reduce((acc, m) => acc + m.installmentValue, 0);
    const totalExpense = operationalExpense + maintExpense;
    const netProfit = totalIncome - totalExpense;

    const taxableBase = totalIncome * 0.60;
    let estimatedTax = 0;
    if (taxableBase > 4664.68) {
      estimatedTax = taxableBase * 0.275 - 869.36;
    } else if (taxableBase > 3751.05) {
      estimatedTax = taxableBase * 0.225 - 636.16;
    } else if (taxableBase > 2826.65) {
      estimatedTax = taxableBase * 0.15 - 354.80;
    } else if (taxableBase > 2259.20) {
      estimatedTax = taxableBase * 0.075 - 142.80;
    } else {
      estimatedTax = 0;
    }
    if (estimatedTax < 10) estimatedTax = 0;

    return {
      uberIncome,
      app99Income,
      partIncome,
      totalIncome,
      operationalExpense,
      maintExpense,
      totalExpense,
      netProfit,
      taxableBase,
      estimatedTax: Number(estimatedTax.toFixed(2)),
      itemsCount: monthItems.length + maintList.length
    };
  }, [transactions, activeMonthMaintenances, reportMonth]);

  // Função Universal de Geração de PDF (Com adaptação segura de escala mobile)
  const handleGeneratePDF = () => {
    const element = document.getElementById('report-printable-card');
    if (!element) {
      notify("Erro ao gerar relatório.");
      return;
    }

    // Detecta se é dispositivo móvel (iPhone/Android) para aplicar escala blindada sem alterar o computador
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    
    const opt = {
      margin:       [5, 5, 5, 5],
      filename:     `Relatorio_Financeiro_${currentUser.nickname}_${reportMonth}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { 
        scale: isMobile ? 1.5 : 2, 
        useCORS: true, 
        letterRendering: true,
        windowWidth: isMobile ? 700 : undefined // Garante enquadramento total vertical no iPhone sem quebrar
      },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    if (window.html2pdf) {
      window.html2pdf().from(element).set(opt).save().then(() => {
        notify("PDF baixado com sucesso!");
      }).catch(() => {
        window.print();
      });
    } else {
      window.print();
    }
  };

  // Função para Compartilhar o PDF no WhatsApp
  const handleShareReportWhatsApp = async () => {
    const element = document.getElementById('report-printable-card');
    if (!element) return;

    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

    const opt = {
      margin:       [5, 5, 5, 5],
      filename:     `Relatorio_Financeiro_${reportMonth}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { 
        scale: isMobile ? 1.5 : 2, 
        useCORS: true,
        windowWidth: isMobile ? 700 : undefined
      },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    const portalUrl = "https://www.gov.br/pt-br/servicos/apurar-carne-leao";

    if (window.html2pdf) {
      try {
        notify("Gerando PDF para envio...");
        const pdfWorker = window.html2pdf().from(element).set(opt);
        const pdfBlob = await pdfWorker.output('blob');
        const file = new File([pdfBlob], `Relatorio_Financeiro_${reportMonth}.pdf`, { type: 'application/pdf' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `Relatório Financeiro ${reportMonth}`,
            text: `Segue o relatório financeiro de ${reportMonth} do DriveControl Pro.\n\n🏛️ Portal Carnê-Leão (Gov.br): ${portalUrl}`
          });
          return;
        }
      } catch (err) {
        // Fallback para texto
      }
    }

    const reportText = `*📊 RELATÓRIO FINANCEIRO — DRIVECONTROL PRO*\n\n` +
      `👤 *Motorista:* ${currentUser.name}\n` +
      `📅 *Mês:* ${reportMonth.split('-').reverse().join('/')}\n\n` +
      `🚗 *Ganhos Brutos:*\n` +
      `• Uber: R$ ${reportData.uberIncome.toFixed(2)}\n` +
      `• 99 App: R$ ${reportData.app99Income.toFixed(2)}\n` +
      `• Particular: R$ ${reportData.partIncome.toFixed(2)}\n` +
      `👉 *Total de Entradas: R$ ${reportData.totalIncome.toFixed(2)}*\n\n` +
      `📉 *Despesas e Saídas:*\n` +
      `• Operacionais: R$ ${reportData.operationalExpense.toFixed(2)}\n` +
      `• Manutenções: R$ ${reportData.maintExpense.toFixed(2)}\n` +
      `👉 *Total de Saídas: R$ ${reportData.totalExpense.toFixed(2)}*\n\n` +
      `💰 *Saldo Líquido:* R$ ${reportData.netProfit.toFixed(2)}\n\n` +
      `🏛️ *Carnê-Leão (Imposto):*\n` +
      `• Base de Cálculo (60%): R$ ${reportData.taxableBase.toFixed(2)}\n` +
      `• Imposto Estimado: R$ ${reportData.estimatedTax.toFixed(2)}\n\n` +
      `🔗 *Portal Gov.br:* ${portalUrl}`;

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(reportText)}`;
    window.open(url, '_blank');
  };

  // Compartilhamento do App
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText = `*🚗 DRIVECONTROL PRO — Controle Financeiro para Motoristas*\n\nControle seus ganhos da Uber, 99 e corridas particulares, gastos e cálculo de Carnê-Leão.\n\nAcesse e instale grátis:\n${appUrl}`;

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleWhatsAppShare = () => {
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank');
  };

  // TELA DE LOGIN / CADASTRO
  if (!currentUser) {
    const isFormValid = nickname.trim().length >= 3 && password.length >= 6;

    return (
      <div className="min-h-screen bg-[#0A0A0A] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-neutral-900 border border-[#00FF66]/30 rounded-2xl p-6 shadow-2xl">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-[#00FF66]/10 border border-[#00FF66] flex items-center justify-center mb-3">
              <Car className="text-[#00FF66]" size={30} />
            </div>
            <h1 className="text-2xl font-black tracking-wider">
              DRIVE<span className="text-[#00FF66]">CONTROL</span> PRO
            </h1>
            <p className="text-xs text-gray-400 mt-1">
              Gestão financeira inteligente para motoristas de aplicativo
            </p>
            <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full bg-black border border-gray-800 text-gray-300">
              <span className={`w-2 h-2 rounded-full ${firebaseReady ? 'bg-[#00FF66]' : 'bg-yellow-500 animate-pulse'}`} />
              {firebaseReady ? 'Nuvem Firebase Conectada' : 'Conectando à nuvem...'}
            </span>
          </div>

          <div className="grid grid-cols-2 bg-black p-1 rounded-xl border border-gray-800 mb-5">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setNickname('');
                setDriverName('');
                setPassword('');
                setAuthError('');
              }}
              className={`py-2 text-xs font-bold rounded-lg transition ${
                authMode === 'login' ? 'bg-[#00FF66] text-black' : 'text-gray-400'
              }`}
            >
              Já Tenho Conta
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setNickname('');
                setDriverName('');
                setPassword('');
                setAuthError('');
              }}
              className={`py-2 text-xs font-bold rounded-lg transition ${
                authMode === 'register' ? 'bg-[#00FF66] text-black' : 'text-gray-400'
              }`}
            >
              Primeiro Acesso
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} autoComplete="off" className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="text-xs text-gray-400 block mb-1">Seu Nome</label>
                <input
                  type="text"
                  autoComplete="off"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Ex: Rafael Silva"
                  className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-[#00FF66] outline-none"
                />
              </div>
            )}

            <div>
              <label className="text-xs text-gray-400 block mb-1">
                Apelido Único (Login)
              </label>
              <input
                type="text"
                autoComplete="off"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ex: rafael_driver"
                className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-[#00FF66] outline-none"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs text-gray-400">Senha (mínimo 6 dígitos)</label>
                <span className={`text-[11px] font-bold ${password.length >= 6 ? 'text-[#00FF66]' : 'text-gray-500'}`}>
                  {password.length}/6 dígitos
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full bg-black border border-gray-700 rounded-xl p-3 pr-10 text-sm text-white focus:border-[#00FF66] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {authError && (
              <div className="bg-red-500/10 border border-red-500/40 text-red-400 text-xs p-3 rounded-xl">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={!isFormValid || authLoading || !firebaseReady}
              className={`w-full py-3.5 rounded-xl font-black text-sm transition ${
                isFormValid && firebaseReady
                  ? 'bg-[#00FF66] text-black hover:bg-[#00d957] cursor-pointer'
                  : 'bg-gray-800 text-gray-500 cursor-not-allowed'
              }`}
            >
              {authLoading
                ? 'Conectando...'
                : authMode === 'login'
                ? 'Entrar no Aplicativo'
                : 'Criar Conta e Entrar'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // PAINEL PRINCIPAL DO MOTORISTA
  return (
    <div className="min-h-screen bg-[#0A0A0A] text-gray-100 pb-16">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#00FF66] text-black font-bold text-xs px-4 py-3 rounded-xl shadow-xl">
          {toast}
        </div>
      )}

      {/* Cabeçalho */}
      <header className="bg-black border-b border-[#00FF66]/30 px-4 py-3.5 sticky top-0 z-30 print:hidden">
        <div className="max-w-4xl mx-auto flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#00FF66]/10 border border-[#00FF66]/40">
              <Car className="text-[#00FF66]" size={22} />
            </div>
            <div>
              <h1 className="text-base font-black tracking-wider text-white leading-none">
                DRIVE<span className="text-[#00FF66]">CONTROL</span>
              </h1>
              <span className="text-[11px] text-gray-400">
                Olá, <strong className="text-[#00FF66]">{currentUser.name}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowShareModal(true)}
              className="flex items-center gap-1.5 bg-[#00FF66]/15 border border-[#00FF66]/40 text-[#00FF66] hover:bg-[#00FF66] hover:text-black px-3 py-1.5 rounded-lg text-xs font-bold transition"
            >
              <Share2 size={14} /> Instalar / Enviar
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 bg-neutral-900 border border-gray-700 hover:border-red-500 text-gray-300 hover:text-red-400 px-3 py-1.5 rounded-lg text-xs font-semibold transition"
            >
              <LogOut size={14} /> Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 space-y-5">
        {/* Seletor de Data (Agenda) */}
        <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <Calendar className="text-[#00FF66]" size={20} />
            <div>
              <p className="text-xs text-gray-400">Data selecionada na agenda</p>
              <p className="text-sm font-bold text-white">Controle Diário e Mensal</p>
            </div>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-black border border-[#00FF66]/40 rounded-xl px-3 py-2 text-sm text-white focus:border-[#00FF66] outline-none"
          />
        </div>

        {/* Quadro Consolidado Superior: Diário e Mensal */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:hidden">
          {/* Resumo do Dia */}
          <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Consolidado do Dia ({selectedDate.split('-').reverse().join('/')})
              </span>
              <span className="text-[11px] bg-[#00FF66]/10 text-[#00FF66] px-2 py-0.5 rounded font-semibold">
                Diário
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-black/60 p-2.5 rounded-xl border border-gray-800">
                <p className="text-[11px] text-gray-400">Entradas</p>
                <p className="text-sm font-black text-[#22c55e]">
                  R$ {summary.dayIncome.toFixed(2)}
                </p>
              </div>
              <div className="bg-black/60 p-2.5 rounded-xl border border-gray-800">
                <p className="text-[11px] text-gray-400">Saídas</p>
                <p className="text-sm font-black text-[#ef4444]">
                  R$ {summary.dayExpense.toFixed(2)}
                </p>
              </div>
              <div className="bg-black/60 p-2.5 rounded-xl border border-gray-800">
                <p className="text-[11px] text-gray-400">Saldo Dia</p>
                <p className={`text-sm font-black ${summary.dayNet >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
                  R$ {summary.dayNet.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {/* Resumo do Mês */}
          <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-300">
                Consolidado do Mês ({selectedMonth.split('-').reverse().join('/')})
              </span>
              <span className="text-[11px] bg-black text-gray-300 px-2 py-0.5 rounded border border-gray-800">
                Inclui Parcelas
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-black/60 p-2.5 rounded-xl border border-gray-800">
                <p className="text-[11px] text-gray-400">Entradas Mês</p>
                <p className="text-sm font-black text-[#22c55e]">
                  R$ {summary.monthIncome.toFixed(2)}
                </p>
              </div>
              <div className="bg-black/60 p-2.5 rounded-xl border border-gray-800">
                <p className="text-[11px] text-gray-400">Saídas + Parc.</p>
                <p className="text-sm font-black text-[#ef4444]">
                  R$ {summary.monthTotalExpense.toFixed(2)}
                </p>
              </div>
              <div className="bg-black/60 p-2.5 rounded-xl border border-gray-800">
                <p className="text-[11px] text-gray-400">Lucro Mês</p>
                <p className={`text-sm font-black ${summary.monthNet >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
                  R$ {summary.monthNet.toFixed(2)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Abas de Navegação */}
        <div className="grid grid-cols-4 gap-2 bg-neutral-900 p-1.5 rounded-2xl border border-gray-800 print:hidden">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`py-2.5 rounded-xl text-xs font-bold transition ${
              activeTab === 'dashboard' ? 'bg-[#00FF66] text-black' : 'text-gray-400 hover:text-white'
            }`}
          >
            Extrato
          </button>
          <button
            onClick={() => setActiveTab('lancamentos')}
            className={`py-2.5 rounded-xl text-xs font-bold transition ${
              activeTab === 'lancamentos' ? 'bg-[#00FF66] text-black' : 'text-gray-400 hover:text-white'
            }`}
          >
            + Lançar
          </button>
          <button
            onClick={() => setActiveTab('manutencao')}
            className={`py-2.5 rounded-xl text-xs font-bold transition ${
              activeTab === 'manutencao' ? 'bg-[#00FF66] text-black' : 'text-gray-400 hover:text-white'
            }`}
          >
            Manutenção
          </button>
          <button
            onClick={() => setActiveTab('relatorios')}
            className={`py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
              activeTab === 'relatorios' ? 'bg-[#00FF66] text-black' : 'text-[#00FF66] hover:bg-[#00FF66]/10'
            }`}
          >
            <FileText size={14} /> Relatórios
          </button>
        </div>

        {/* ABA 1: EXTRATO DO DIA */}
        {activeTab === 'dashboard' && (
          <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center justify-between">
              <span>Movimentações em {selectedDate.split('-').reverse().join('/')}</span>
              <span className="text-xs text-gray-400">{summary.dayItems.length} registros</span>
            </h2>

            {summary.dayItems.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-8">
                Nenhum ganho ou gasto lançado para esta data. Clique em "+ Lançar" para registrar.
              </p>
            ) : (
              <div className="space-y-2.5">
                {summary.dayItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between bg-black/60 border border-gray-800 p-3 rounded-xl"
                  >
                    <div className="flex items-center gap-3">
                      {item.type === 'income' ? (
                        <PlatformBadge platform={item.platform} />
                      ) : (
                        <span className="px-2.5 py-1 rounded-md bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-bold">
                          {item.category}
                        </span>
                      )}
                      <span className="text-xs text-gray-300">{item.description}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-sm font-black ${
                          item.type === 'income' ? 'text-[#22c55e]' : 'text-[#ef4444]'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'} R$ {item.amount.toFixed(2)}
                      </span>
                      <button
                        onClick={() => deleteDoc(doc(db, 'transactions', item.id))}
                        className="text-gray-500 hover:text-red-400 transition"
                        title="Excluir registro"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ABA 2: LANÇAR CORRIDAS E GASTOS */}
        {activeTab === 'lancamentos' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Registrar Corridas */}
            <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-[#22c55e] mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2"><TrendingUp size={18} /> Registrar Ganhos do Dia</span>
                <span className="text-[11px] text-gray-400">Data: {selectedDate.split('-').reverse().join('/')}</span>
              </h3>
              <form onSubmit={handleAddEarning} className="space-y-4">
                <div>
                  <label className="text-xs text-gray-400 block mb-2">Selecione a Plataforma</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['Uber', '99', 'Particular'].map((plat) => (
                      <button
                        type="button"
                        key={plat}
                        onClick={() => setPlatform(plat)}
                        className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition ${
                          platform === plat
                            ? 'border-[#00FF66] bg-[#00FF66]/10'
                            : 'border-gray-800 bg-black hover:border-gray-600'
                        }`}
                      >
                        <PlatformBadge platform={plat} />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-400 block mb-1">
                    Valor Feito (R$) {earnAmount ? <span className="text-[#22c55e] font-bold">• Valor já lançado carregado para edição</span> : null}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={earnAmount}
                    onChange={(e) => setEarnAmount(e.target.value)}
                    placeholder="Ex: 145.50"
                    className="w-full bg-black border border-gray-700 rounded-xl p-3 text-white focus:border-[#00FF66] outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#00FF66] hover:bg-[#00d957] text-black font-black py-3 rounded-xl text-sm transition"
                >
                  {earnAmount ? 'Atualizar Ganho' : 'Salvar Ganho'} ({platform})
                </button>
              </form>
            </div>

            {/* Registrar Gastos */}
            <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-[#ef4444] mb-4 flex items-center gap-2">
                <TrendingDown size={18} /> Registrar Gasto Diário
              </h3>
              <form onSubmit={handleAddExpense} className="space-y-4">
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Tipo de Despesa</label>
                  <select
                    value={expenseCategory}
                    onChange={(e) => setExpenseCategory(e.target.value)}
                    className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-red-400 outline-none"
                  >
                    <option value="Recarga Elétrica">⚡ Recarga Carro Elétrico</option>
                    <option value="Gasolina / Combustível">⛽ Gasolina / Combustível</option>
                    <option value="Alimentação">🍔 Comida / Lanche na Rua</option>
                    <option value="Outros Gastos">🧾 Outros Gastos</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-gray-400 block mb-1">Observação (Opcional)</label>
                  <input
                    type="text"
                    value={expenseDesc}
                    onChange={(e) => setExpenseDesc(e.target.value)}
                    placeholder="Ex: Eletroposto Barra / Almoço"
                    className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-red-400 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-gray-400 block mb-1">Valor Gasto (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    placeholder="Ex: 38.00"
                    className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-red-400 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-3 rounded-xl text-sm transition"
                >
                  Salvar Despesa
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ABA 3: MANUTENÇÃO PARCELADA */}
        {activeTab === 'manutencao' && (
          <div className="space-y-5">
            <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-[#00FF66] mb-1 flex items-center gap-2">
                <Wrench size={18} /> Cadastrar Manutenção Parcelada
              </h3>
              <p className="text-xs text-gray-400 mb-4">
                O sistema divide o valor total automaticamente e lança a parcela no mês inicial e nos meses seguintes.
              </p>

              <form onSubmit={handleAddMaintenance} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Serviço / Peça</label>
                  <input
                    type="text"
                    required
                    value={maintDesc}
                    onChange={(e) => setMaintDesc(e.target.value)}
                    placeholder="Ex: Jogo de Pneus / Suspensão"
                    className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-[#00FF66] outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-gray-400 block mb-1">Mês da 1ª Parcela</label>
                  <input
                    type="month"
                    required
                    value={maintStartMonth}
                    onChange={(e) => setMaintStartMonth(e.target.value)}
                    className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-[#00FF66] outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-gray-400 block mb-1">Valor Total (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={maintTotal}
                    onChange={(e) => setMaintTotal(e.target.value)}
                    placeholder="Ex: 1000.00"
                    className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-[#00FF66] outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-gray-400 block mb-1">Quantidade de Parcelas</label>
                  <input
                    type="number"
                    min="1"
                    max="48"
                    required
                    value={maintInstallments}
                    onChange={(e) => setMaintInstallments(e.target.value)}
                    placeholder="Ex: 10"
                    className="w-full bg-black border border-gray-700 rounded-xl p-3 text-sm text-white focus:border-[#00FF66] outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full bg-[#00FF66] hover:bg-[#00d957] text-black font-black py-3 rounded-xl text-sm transition"
                  >
                    Lançar e Distribuir Parcelas nos Meses
                  </button>
                </div>
              </form>
            </div>

            {/* Parcelas ativas no mês selecionado */}
            <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-5">
              <h4 className="text-sm font-bold text-white mb-3">
                Parcelas de Manutenção em {selectedMonth.split('-').reverse().join('/')}
              </h4>
              {activeMonthMaintenances.length === 0 ? (
                <p className="text-xs text-gray-500">
                  Nenhuma parcela de manutenção vencendo neste mês.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeMonthMaintenances.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between bg-black/60 border border-gray-800 p-3.5 rounded-xl"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{m.description}</p>
                        <p className="text-xs text-gray-400">
                          Parcela <strong className="text-[#00FF66]">{m.currentInstallment}/{m.installments}</strong> • Total R$ {m.totalAmount.toFixed(2)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-black text-[#ef4444]">
                          - R$ {m.installmentValue.toFixed(2)}
                        </span>
                        <button
                          onClick={() => deleteDoc(doc(db, 'maintenances', m.id))}
                          className="text-gray-500 hover:text-red-400"
                          title="Remover parcelamento"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA 4: RELATÓRIO MENSAL E CARNÊ-LEÃO */}
        {activeTab === 'relatorios' && (
          <div className="space-y-5">
            <div className="bg-neutral-900 border border-gray-800 rounded-3xl p-6 space-y-6 shadow-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
                <div>
                  <h3 className="text-lg font-black text-white flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-neutral-800 border border-gray-700">
                      <FileText className="text-white" size={20} />
                    </div>
                    Relatório Financeiro & Carnê-Leão
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
                    Balanço gerencial completo com apuração de imposto mensal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="bg-black border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold focus:border-gray-500 outline-none"
                  />
                  <button
                    onClick={handleGeneratePDF}
                    className="bg-white hover:bg-gray-200 text-black font-black px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg"
                  >
                    <Download size={15} /> Baixar PDF
                  </button>
                  <button
                    onClick={handleShareReportWhatsApp}
                    className="bg-[#25D366] hover:bg-[#1ebe5d] text-black font-black px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-[#25D366]/20"
                  >
                    <MessageCircle size={15} /> Enviar PDF no WhatsApp
                  </button>
                </div>
              </div>

              {/* CARD DE VISUALIZAÇÃO EXECUTIVO (COM ID PARA GERAÇÃO DO PDF) */}
              <div id="report-printable-card" className="bg-black border border-gray-800 rounded-2xl p-6 space-y-6 shadow-inner text-white max-w-2xl mx-auto w-full">
                {/* Cabeçalho do Relatório */}
                <div className="border-b border-gray-800 pb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-gray-800 flex items-center justify-center">
                      <Car className="text-white" size={24} />
                    </div>
                    <div>
                      <h2 className="text-base font-black tracking-wider text-white">DRIVECONTROL PRO</h2>
                      <p className="text-xs text-gray-400">Motorista: <strong className="text-white">{currentUser.name}</strong> (@{currentUser.nickname})</p>
                    </div>
                  </div>
                  <div className="bg-neutral-900 border border-gray-800 px-4 py-2.5 rounded-xl text-right">
                    <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Período de Referência</p>
                    <p className="text-sm font-black text-white">{reportMonth.split('-').reverse().join('/')}</p>
                  </div>
                </div>

                {/* 1. Entradas Brutas por Plataforma */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                      <TrendingUp size={15} className="text-gray-400" /> 1. Faturamento Bruto por Plataforma
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-neutral-900 border border-gray-800 p-4 rounded-xl flex flex-col justify-between">
                      <span className="text-xs text-gray-400 mb-1">Uber</span>
                      <span className="text-base font-black text-[#22c55e]">R$ {reportData.uberIncome.toFixed(2)}</span>
                    </div>
                    <div className="bg-neutral-900 border border-gray-800 p-4 rounded-xl flex flex-col justify-between">
                      <span className="text-xs text-gray-400 mb-1">99 App</span>
                      <span className="text-base font-black text-[#22c55e]">R$ {reportData.app99Income.toFixed(2)}</span>
                    </div>
                    <div className="bg-neutral-900 border border-gray-800 p-4 rounded-xl flex flex-col justify-between">
                      <span className="text-xs text-gray-400 mb-1">Particular</span>
                      <span className="text-base font-black text-[#22c55e]">R$ {reportData.partIncome.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="bg-neutral-900 border border-gray-800 p-4 rounded-xl flex justify-between items-center">
                    <span className="text-xs font-bold text-gray-300">Faturamento Bruto Total:</span>
                    <span className="text-lg font-black text-[#22c55e]">R$ {reportData.totalIncome.toFixed(2)}</span>
                  </div>
                </div>

                {/* 2. Despesas e Lucro Líquido */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                      <TrendingDown size={15} className="text-gray-400" /> 2. Despesas, Manutenções e Lucro
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-neutral-900 border border-gray-800 p-4 rounded-xl flex flex-col justify-between">
                      <span className="text-xs text-gray-400 mb-1">Despesas Operacionais</span>
                      <span className="text-base font-black text-[#ef4444]">R$ {reportData.operationalExpense.toFixed(2)}</span>
                    </div>
                    <div className="bg-neutral-900 border border-gray-800 p-4 rounded-xl flex flex-col justify-between">
                      <span className="text-xs text-gray-400 mb-1">Manutenções (Parcelas)</span>
                      <span className="text-base font-black text-[#ef4444]">R$ {reportData.maintExpense.toFixed(2)}</span>
                    </div>
                    <div className="bg-neutral-900 border border-gray-800 p-4 rounded-xl flex flex-col justify-between">
                      <span className="text-xs text-gray-400 mb-1">Saldo Líquido (Lucro)</span>
                      <span className={`text-base font-black ${reportData.netProfit >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
                        R$ {reportData.netProfit.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Apuração Carnê-Leão */}
                <div className="bg-neutral-900 border border-gray-800 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-gray-400" />
                      <h4 className="text-xs font-black uppercase tracking-wider text-white">
                        3. Apuração de Imposto Mensal (Carnê-Leão)
                      </h4>
                    </div>
                    <span className="text-[10px] bg-black text-gray-300 font-bold px-2.5 py-1 rounded-lg border border-gray-800 w-fit">
                      Regra Transporte: 60% Tributável / 40% Isento
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="bg-black p-3.5 rounded-xl border border-gray-800">
                      <p className="text-gray-400 mb-1">Base de Cálculo Tributável (60%):</p>
                      <p className="text-sm font-black text-white">R$ {reportData.taxableBase.toFixed(2)}</p>
                    </div>
                    <div className="bg-black p-3.5 rounded-xl border border-gray-800">
                      <p className="text-gray-400 mb-1">Imposto Estimado a Recolher:</p>
                      <p className="text-sm font-black text-[#22c55e]">R$ {reportData.estimatedTax.toFixed(2)}</p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                    <p className="text-[11px] text-gray-400">
                      Recolha mensalmente via DARF. Acesse: <span className="text-white underline">www.gov.br/pt-br/servicos/apurar-carne-leao</span>
                    </p>
                    <a
                      href="https://www.gov.br/pt-br/servicos/apurar-carne-leao"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 bg-neutral-800 hover:bg-neutral-700 text-white font-black px-4 py-2.5 rounded-xl text-xs transition border border-gray-700 cursor-pointer print:hidden"
                    >
                      Acessar Portal Carnê-Leão (Gov.br) <ExternalLink size={13} />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modal de Compartilhamento */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 print:hidden">
          <div className="bg-neutral-900 border border-[#00FF66]/40 rounded-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Smartphone className="text-[#00FF66]" size={18} /> Instalar e Compartilhar
              </h3>
              <button
                onClick={() => setShowShareModal(false)}
                className="text-gray-400 hover:text-white text-sm font-bold"
              >
                Fechar ✕
              </button>
            </div>

            <div className="bg-black border border-gray-800 rounded-xl p-3 text-xs text-gray-300 space-y-1">
              <p className="font-bold text-[#00FF66]">🚗 DRIVECONTROL PRO</p>
              <p>Controle financeiro completo para motoristas de app. Envie o link para seus amigos criarem a conta grátis deles:</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleWhatsAppShare}
                className="bg-[#25D366] hover:bg-[#1ebe5d] text-black font-black py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5"
              >
                <Share2 size={15} /> Enviar no WhatsApp
              </button>
              <button
                onClick={handleCopyInvite}
                className="bg-neutral-800 hover:bg-neutral-700 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 border border-gray-700"
              >
                {copied ? <Check size={15} className="text-[#00FF66]" /> : <Copy size={15} />}
                {copied ? 'Convite Copiado!' : 'Copiar Convite'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
