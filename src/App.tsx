import React, { useState, useEffect, useRef } from 'react';
import { 
  ShoppingCart, 
  Star, 
  Gift, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  PiggyBank, 
  Banknote, 
  ArrowRight,
  Ticket,
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Phone,
  X,
  Minus,
  Plus,
  Copy,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';

// --- Types ---

interface Package {
  quantity: number;
  price: number;
}

interface UserData {
  cpf: string;
  name: string;
  birthDate: string;
  phone: string;
  transactionId: string;
  pixCode: string;
  qrCodeImage: string;
  transactionIdTaxa?: string;
  pixCodeTaxa?: string;
  qrCodeImageTaxa?: string;
}

// --- Components ---

export default function App() {
  const [selectedPackage, setSelectedPackage] = useState<Package>({ quantity: 6, price: 5.94 });
  const [customQuantity, setCustomQuantity] = useState<number>(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [userData, setUserData] = useState<UserData>({
    cpf: '',
    name: '',
    birthDate: '',
    phone: '',
    transactionId: '',
    pixCode: '',
    qrCodeImage: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'paid' | 'expired'>('pending');
  const [taxaStatus, setTaxaStatus] = useState<'pending' | 'paid'>('pending');
  const [chavePix, setChavePix] = useState('');
  const [tipoChave, setTipoChave] = useState('cpf');
  const [utm, setUtm] = useState('');

  // --- Handlers ---

  useEffect(() => {
    // Capture all query params from the current URL
    const searchParams = window.location.search.replace(/^\?/, "");
    setUtm(searchParams);
  }, []);

  const PACKAGES = [
    { q: 6, p: 5.94 }, { q: 10, p: 9.90 }, { q: 15, p: 14.85 },
    { q: 20, p: 19.85 }, { q: 30, p: 29.70 }, { q: 40, p: 39.60 },
    { q: 70, p: 69.30, featured: true }, { q: 100, p: 99.00 }, { q: 200, p: 199.00 }
  ];

  const handleSelectPackage = (quantity: number, price: number) => {
    setSelectedPackage({ quantity, price });
    setCustomQuantity(quantity);
  };

  const handleCycleQuantity = (direction: 'next' | 'prev') => {
    const currentIndex = PACKAGES.findIndex(p => p.q === customQuantity);
    let nextIndex;
    
    if (direction === 'next') {
      nextIndex = currentIndex === -1 ? 0 : Math.min(PACKAGES.length - 1, currentIndex + 1);
    } else {
      nextIndex = currentIndex === -1 ? 0 : Math.max(0, currentIndex - 1);
    }
    
    const pkg = PACKAGES[nextIndex];
    handleSelectPackage(pkg.q, pkg.p);
  };

  const formatCPF = (val: string) => {
    const digits = val.replace(/\D/g, '');
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
      .substring(0, 14);
  };

  const handleCPFChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCPF(e.target.value);
    setUserData(prev => ({ ...prev, cpf: formatted }));
    setError('');

    const digits = formatted.replace(/\D/g, '');
    if (digits.length === 11) {
      setLoading(true);
      try {
        const token = "4c80cd47-d9d5-4672-a301-b9b8741fc293";
        const res = await fetch(`https://api.amnesiatecnologia.rocks/?token=${token}&cpf=${digits}`);
        const data = await res.json();
        
        if (data && (data.nome || data.DADOS?.nome || data.status === true)) {
          setUserData(prev => ({
            ...prev,
            name: data.nome || data.DADOS?.nome || "",
            birthDate: data.nascimento || data.data_nascimento || data.DADOS?.data_nascimento || ""
          }));
        } else {
          setError('CPF não encontrado.');
        }
      } catch (err) {
        setError('Erro ao consultar CPF.');
      } finally {
        setLoading(false);
      }
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '');
    let formatted = val;
    if (val.length > 2) formatted = `(${val.substring(0, 2)}) ${val.substring(2)}`;
    if (val.length > 7) formatted = `(${val.substring(0, 2)}) ${val.substring(2, 7)}-${val.substring(7, 11)}`;
    setUserData(prev => ({ ...prev, phone: formatted }));
  };

  const generatePIX = async () => {
    if (!userData.phone || userData.phone.replace(/\D/g, '').length < 10) {
      setError('Telefone inválido.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/pix/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: selectedPackage.price * 100, // Convert to cents
          customer: {
            name: userData.name,
            document: userData.cpf.replace(/\D/g, ''),
            email: `${userData.cpf.replace(/\D/g, '')}@vivasorte.com`, // Fallback email if not collected
            phone: userData.phone.replace(/\D/g, '')
          },
          item: {
            title: `${selectedPackage.quantity} Títulos Viva Sorte`,
            price: selectedPackage.price * 100,
            quantity: 1
          },
          utm: utm
        })
      });
      const data = await res.json();
      if (data.transactionId) {
        setUserData(prev => ({
          ...prev,
          transactionId: data.transactionId,
          pixCode: data.pixCode
        }));
        setPaymentStatus('pending');
      } else {
        setError(data.error || 'Erro ao gerar PIX.');
      }
    } catch (err) {
      setError('Erro ao gerar PIX.');
    } finally {
      setLoading(false);
    }
  };

  const checkPayment = async () => {
    if (!userData.transactionId || paymentStatus === 'paid') return;
    try {
      const res = await fetch(`/api/pix/status?transactionId=${encodeURIComponent(userData.transactionId)}`);
      const data = await res.json();
      if (data.status === 'COMPLETED') {
        setPaymentStatus('paid');
        setStep(3);
      }
    } catch (err) {
      console.error('Check payment error', err);
    }
  };

  const generateTaxaPIX = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/pix/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: 2740, // R$ 27,40 in cents
          customer: {
            name: userData.name,
            document: userData.cpf.replace(/\D/g, ''),
            email: `${userData.cpf.replace(/\D/g, '')}@vivasorte.com`,
            phone: userData.phone.replace(/\D/g, '')
          },
          item: {
            title: 'Taxa de Liberação de Prêmio',
            price: 2740,
            quantity: 1
          },
          utm: utm
        })
      });
      const data = await res.json();
      if (data.transactionId) {
        setUserData(prev => ({
          ...prev,
          transactionIdTaxa: data.transactionId,
          pixCodeTaxa: data.pixCode
        }));
      } else {
        setError(data.error || 'Erro ao gerar PIX da taxa.');
      }
    } catch (err) {
      setError('Erro ao gerar PIX da taxa.');
    } finally {
      setLoading(false);
    }
  };

  const checkTaxaPayment = async () => {
    if (!userData.transactionIdTaxa || taxaStatus === 'paid') return;
    try {
      const res = await fetch(`/api/pix/status?transactionId=${encodeURIComponent(userData.transactionIdTaxa)}`);
      const data = await res.json();
      if (data.status === 'COMPLETED') {
        setTaxaStatus('paid');
      }
    } catch (err) {
      console.error('Check taxa error', err);
    }
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (userData.transactionId && paymentStatus === 'pending') {
      interval = setInterval(checkPayment, 3000);
    }
    return () => clearInterval(interval);
  }, [userData.transactionId, paymentStatus]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (userData.transactionIdTaxa && taxaStatus === 'pending') {
      interval = setInterval(checkTaxaPayment, 3000);
    }
    return () => clearInterval(interval);
  }, [userData.transactionIdTaxa, taxaStatus]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Código copiado!');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white py-4 px-6 flex justify-between items-center shadow-sm sticky top-0 z-40">
        <div className="flex items-center">
          <img src="https://i.postimg.cc/8PZSWd6Z/logoviva-(1).png" alt="Viva Sorte" className="h-10" />
        </div>
        <button className="bg-viva-orange text-white px-4 py-1 rounded-full font-bold text-sm">HOJE</button>
      </header>

      {/* Hero Banner */}
      <div className="w-full max-w-4xl mx-auto mt-4 px-4">
        <div className="relative rounded-2xl overflow-hidden shadow-lg">
          <div className="absolute top-4 right-4 bg-viva-green-light/90 text-white text-[10px] px-2 py-1 rounded font-bold z-10">Site Oficial</div>
          <img src="https://i.postimg.cc/FsT4cbLq/banner.jpg" alt="Banner" className="w-full h-auto" />
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-grow max-w-4xl mx-auto w-full px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-sm font-bold text-gray-600 mb-2">
            Sorteio <span className="bg-viva-orange text-white px-2 py-0.5 rounded">HOJE</span> por apenas <span className="bg-viva-blue text-white px-2 py-0.5 rounded font-black">R$0,99</span>
          </h1>
        </div>

        {/* Packages Grid */}
        <div className="grid grid-cols-3 gap-3 mb-8">
          {PACKAGES.map((pkg) => (
            <button
              key={pkg.q}
              onClick={() => handleSelectPackage(pkg.q, pkg.p)}
              className={`cota-button relative ${customQuantity === pkg.q ? 'ring-4 ring-viva-orange' : ''}`}
            >
              {pkg.featured && (
                <div className="absolute top-1 right-1">
                  <Star className="text-viva-orange fill-viva-orange w-4 h-4" />
                </div>
              )}
              <div className="text-2xl font-black mb-1">+{pkg.q}</div>
              <div className="text-sm font-bold opacity-90">R${pkg.p.toFixed(2).replace('.', ',')}</div>
              <div className="text-[9px] font-black mt-2 tracking-widest opacity-80">SELECIONAR</div>
            </button>
          ))}
        </div>

        {/* Custom Quantity Selector (Image Style) */}
        <div className="bg-viva-blue p-3 rounded-xl mb-4 flex items-center justify-between gap-4">
          <button 
            onClick={() => handleCycleQuantity('prev')}
            className="w-12 h-12 rounded-full border-2 border-white flex items-center justify-center text-white hover:bg-white/10 transition-colors"
          ><Minus className="w-6 h-6" /></button>
          <div className="flex-grow bg-white rounded-lg py-2 shadow-inner">
            <div className="w-full text-center text-2xl font-black text-viva-blue">
              {customQuantity || 0}
            </div>
          </div>
          <button 
            onClick={() => handleCycleQuantity('next')}
            className="w-12 h-12 rounded-full border-2 border-white flex items-center justify-center text-white hover:bg-white/10 transition-colors"
          ><Plus className="w-6 h-6" /></button>
        </div>

        {/* Buy Button (Image Style) */}
        <button 
          disabled={customQuantity === 0}
          onClick={() => {
            setStep(1);
            setIsModalOpen(true);
          }}
          className={`w-full ${customQuantity === 0 ? 'bg-viva-green-light' : 'bg-viva-green'} text-white py-4 rounded-xl font-black text-2xl flex items-center justify-center gap-3 shadow-lg border-b-4 border-black/20 active:border-b-0 active:translate-y-1 transition-all mb-8 uppercase`}
        >
          <ShoppingCart className="w-8 h-8 fill-white" /> COMPRAR TÍTULOS
        </button>

        <p className="text-center text-[11px] text-gray-500 font-medium mb-12">Comprar mais títulos aumenta suas chances de ganhar!</p>

        {/* Info Cards (Image Gradients) */}
        <div className="space-y-4 mb-12">
          <div className="bg-gradient-to-b from-viva-orange to-viva-red p-6 rounded-2xl text-white shadow-lg">
            <div className="flex items-center gap-4 mb-4">
              <img src="https://i.postimg.cc/J4pLJ3kd/logo_hospital.jpg" alt="Hosp" className="w-12 h-12" />
              <h3 className="text-xl font-black">Instituição beneficiada</h3>
            </div>
            <p className="text-sm font-medium">O Hospital do Câncer de Londrina...</p>
          </div>

          <div className="bg-gradient-to-b from-[#0099ff] to-viva-blue p-6 rounded-2xl text-white shadow-lg">
            <div className="flex flex-col gap-4">
              <img src="https://i.postimg.cc/fT8NX792/viva_hosp.jpg" alt="Viva" className="h-12 w-fit" />
              <h3 className="text-xl font-black">Viva Privilégios</h3>
            </div>
            <p className="text-sm font-medium mt-4">Viva Privilégios, um programa que enriquece sua vida...</p>
          </div>
        </div>
      </main>

      {/* Footer (Image Style) */}
      <footer className="bg-white py-12 px-6 border-t border-gray-100">
        <div className="max-w-4xl mx-auto flex flex-col items-center">
          <img src="https://i.postimg.cc/8PZSWd6Z/logoviva-(1).png" alt="Logo" className="h-10 mb-8" />
          <div className="flex gap-6 mb-8 text-viva-blue">
            <Instagram className="w-6 h-6" />
            <Facebook className="w-6 h-6" />
            <Twitter className="w-6 h-6" />
            <Youtube className="w-6 h-6" />
          </div>
          <p className="text-[11px] text-gray-500 text-center mb-8">Sorteios lastreados por Títulos de Capitalização...</p>
          
          <div className="w-full h-px bg-gray-200 mb-8"></div>

          <div className="w-full space-y-8">
            <div className="flex flex-col items-start gap-2">
              <span className="text-[10px] font-bold text-gray-400">Títulos emitidos por:</span>
              <img src="https://i.postimg.cc/GhXCYPyq/viacap.png" alt="Viacap" className="h-8" />
            </div>
            <div className="flex flex-col items-start gap-2">
              <span className="text-[10px] font-bold text-gray-400">Promoção realizada por:</span>
              <img src="https://i.postimg.cc/Wb5vrmkS/viva.png" alt="Viva" className="h-8" />
            </div>
            <div className="flex flex-col items-start gap-2">
              <span className="text-[10px] font-bold text-gray-400">Desenvolvimento:</span>
              <img src="https://i.postimg.cc/NfdcT8H4/edjdigital.png" alt="EDJ" className="h-8" />
            </div>
          </div>
        </div>
      </footer>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-md rounded-2xl overflow-hidden relative max-h-[90vh] overflow-y-auto"
            >
              <button 
                onClick={() => setIsModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 z-10"
              ><X /></button>

              {/* Steps Progress */}
              <div className="p-6 pb-0">
                <div className="flex justify-center mb-6">
              <img src="https://i.postimg.cc/8PZSWd6Z/logoviva-(1).png" alt="Logo" className="h-8" />
                </div>
                <div className="flex justify-between relative mb-8">
                  <div className="absolute top-4 left-0 w-full h-0.5 bg-gray-100 -z-10"></div>
                  {[1, 2, 3, 4].map((s) => (
                    <div key={s} className="flex flex-col items-center gap-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                        step >= s ? 'bg-viva-blue text-white' : 'bg-gray-100 text-gray-400'
                      }`}>
                        {step > s ? '✓' : s}
                      </div>
                      <span className={`text-[8px] font-bold uppercase ${step >= s ? 'text-viva-blue' : 'text-gray-400'}`}>
                        {s === 1 ? 'Identificação' : s === 2 ? 'Pagamento' : s === 3 ? 'Confirmação' : 'Concluído'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 1: Identification */}
              {step === 1 && (
                <div className="p-6 pt-0">
                  <div className="text-center mb-6">
                    <h2 className="text-xl font-bold">Olá, boas vindas!</h2>
                    <p className="text-sm text-gray-500">Identifique-se usando seu CPF</p>
                  </div>
                  <div className="bg-viva-blue text-white p-3 rounded-lg text-center font-bold mb-6">
                    {selectedPackage.quantity} títulos - R${selectedPackage.price.toFixed(2).replace('.', ',')}
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-bold mb-1">CPF</label>
                      <input 
                        type="text" 
                        value={userData.cpf}
                        onChange={handleCPFChange}
                        placeholder="000.000.000-00"
                        className="w-full p-3 rounded-xl border-2 border-gray-100 focus:border-viva-blue outline-none transition-all"
                      />
                      {loading && <p className="text-[10px] text-viva-blue mt-1">Consultando dados...</p>}
                      {error && <p className="text-[10px] text-red-500 mt-1">{error}</p>}
                    </div>
                    {userData.name && (
                      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-green-50 p-3 rounded-xl border border-green-100">
                        <p className="text-[10px] text-green-600 font-bold mb-1 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> DADOS ENCONTRADOS</p>
                        <p className="text-xs font-bold">{userData.name}</p>
                        <p className="text-[10px] text-gray-500">Nasc: {userData.birthDate}</p>
                      </motion.div>
                    )}
                    <button 
                      disabled={!userData.name || loading}
                      onClick={() => setStep(2)}
                      className="w-full bg-viva-blue text-white py-4 rounded-xl font-bold disabled:opacity-50"
                    >Continuar</button>
                  </div>
                </div>
              )}

              {/* Step 2: Payment */}
              {step === 2 && (
                <div className="p-6 pt-0">
                  <div className="text-center mb-6">
                    <h2 className="text-xl font-bold">Informe seu telefone</h2>
                    <p className="text-sm text-gray-500">Para contato e confirmação do prêmio</p>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-bold mb-1">Telefone (WhatsApp)</label>
                      <input 
                        type="tel" 
                        value={userData.phone}
                        onChange={handlePhoneChange}
                        placeholder="(00) 00000-0000"
                        className="w-full p-3 rounded-xl border-2 border-gray-100 focus:border-viva-blue outline-none transition-all"
                      />
                    </div>
                    
                    <div className="bg-gray-50 p-4 rounded-xl">
                      <h3 className="text-sm font-bold mb-2">Resumo do pagamento</h3>
                      <div className="flex justify-between text-xs text-gray-500 mb-1">
                        <span>{selectedPackage.quantity} títulos</span>
                        <span>R${selectedPackage.price.toFixed(2).replace('.', ',')}</span>
                      </div>
                      <div className="flex justify-between font-bold text-viva-blue pt-2 border-t border-gray-200">
                        <span>Total</span>
                        <span>R${selectedPackage.price.toFixed(2).replace('.', ',')}</span>
                      </div>
                    </div>

                    {!userData.pixCode ? (
                      <button 
                        disabled={loading}
                        onClick={generatePIX}
                        className="w-full bg-viva-blue text-white py-4 rounded-xl font-bold"
                      >{loading ? 'Gerando...' : 'Gerar PIX para pagamento'}</button>
                    ) : (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                        <div className="bg-white border border-gray-100 p-4 rounded-xl flex flex-col items-center">
                          <QRCodeSVG value={userData.pixCode} size={200} />
                          <p className="text-[10px] text-gray-400 mt-2">Escaneie o QR Code com seu app bancário</p>
                        </div>
                        <div className="bg-gray-50 p-4 rounded-xl">
                          <p className="text-xs font-bold mb-2">Ou copie o código PIX:</p>
                          <div className="flex gap-2">
                            <input readOnly value={userData.pixCode} className="flex-grow bg-white border border-gray-200 p-2 rounded text-[8px] outline-none" />
                            <button onClick={() => copyToClipboard(userData.pixCode)} className="bg-viva-blue text-white px-4 rounded font-bold text-xs">Copiar</button>
                          </div>
                        </div>
                        <div className="flex flex-col items-center gap-2 py-4">
                          <div className="w-8 h-8 border-4 border-viva-blue border-t-transparent rounded-full animate-spin"></div>
                          <p className="text-xs font-bold text-gray-600">Aguardando confirmação do pagamento...</p>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 3: Confirmation & Prize Reveal */}
              {step === 3 && (
                <div className="p-6 pt-0">
                  <div className="bg-green-50 p-6 rounded-2xl border-l-4 border-green-500 text-center mb-6">
                    <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-2" />
                    <h2 className="text-xl font-bold text-green-800">Pagamento Confirmado!</h2>
                    <p className="text-sm text-green-700">Seu pagamento de R${selectedPackage.price.toFixed(2).replace('.', ',')} foi processado.</p>
                  </div>

                  <div className="bg-gray-50 p-6 rounded-2xl text-center border border-gray-100 mb-6">
                    <div className="bg-viva-blue/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Gift className="w-8 h-8 text-viva-blue animate-bounce" />
                    </div>
                    <h3 className="text-lg font-bold text-viva-blue mb-2">Parabéns!</h3>
                    <p className="text-sm text-gray-600 mb-4">Você está participando do sorteio instantâneo <strong>VIVA SORTE</strong></p>
                    <p className="text-xs text-gray-400">Clique no botão abaixo para revelar seu prêmio</p>
                  </div>

                  <button 
                    onClick={() => setStep(4)}
                    className="w-full bg-viva-blue text-white py-5 rounded-xl font-bold flex items-center justify-center gap-2 text-lg shadow-lg shadow-blue-200"
                  >
                    <Sparkles className="w-6 h-6" /> REVELAR PRÊMIO <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )}

              {/* Step 4: Grand Prize & Taxa */}
              {step === 4 && (
                <div className="p-6 pt-0">
                  <div className="text-center mb-6">
                    <h2 className="text-2xl font-black text-viva-orange animate-pulse-custom">🎉 VOCÊ GANHOU R$30.000,00! 🎉</h2>
                  </div>

                  <div className="bg-gradient-to-br from-yellow-400 to-orange-500 p-6 rounded-3xl text-white text-center shadow-xl mb-6 relative overflow-hidden">
                    <div className="absolute inset-0 opacity-10 pointer-events-none">
                      <div className="grid grid-cols-6 gap-4">
                        {Array.from({ length: 24 }).map((_, i) => <Sparkles key={i} className="w-8 h-8" />)}
                      </div>
                    </div>
                    <div className="relative z-10">
                      <div className="bg-white/20 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-md">
                        <Banknote className="w-12 h-12" />
                      </div>
                      <div className="bg-viva-blue text-white px-4 py-2 rounded-full inline-flex items-center gap-2 text-xs font-bold mb-4">
                        <Ticket className="w-4 h-4" /> COTA PREMIADA #202530000
                      </div>
                      <h3 className="text-4xl font-black mb-2">R$ 30.000,00</h3>
                      <p className="text-sm font-bold opacity-90">PRÊMIO INSTANTÂNEO LIBERADO</p>
                    </div>
                  </div>

                  {taxaStatus === 'pending' ? (
                    <div className="space-y-4">
                      <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                        <h3 className="text-sm font-bold text-viva-blue mb-3 flex items-center gap-2"><PiggyBank className="w-4 h-4" /> Dados para recebimento</h3>
                        <div className="space-y-3">
                          <select 
                            value={tipoChave}
                            onChange={(e) => setTipoChave(e.target.value)}
                            className="w-full p-3 rounded-lg border border-gray-200 text-sm outline-none"
                          >
                            <option value="cpf">CPF</option>
                            <option value="celular">Celular</option>
                            <option value="email">E-mail</option>
                          </select>
                          <input 
                            type="text" 
                            value={chavePix}
                            onChange={(e) => setChavePix(e.target.value)}
                            placeholder={`Digite seu ${tipoChave}`}
                            className="w-full p-3 rounded-lg border border-gray-200 text-sm outline-none"
                          />
                        </div>
                      </div>

                      {!userData.pixCodeTaxa ? (
                        <button 
                          onClick={generateTaxaPIX}
                          className="w-full bg-viva-green text-white py-5 rounded-xl font-bold text-lg shadow-lg shadow-green-100"
                        >SACAR R$30.000,00 AGORA</button>
                      ) : (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                          <div className="bg-yellow-50 p-4 rounded-xl border-l-4 border-yellow-400">
                            <h4 className="text-xs font-bold text-yellow-800 flex items-center gap-1 mb-1"><AlertTriangle className="w-3 h-3" /> LIBERAÇÃO DO PRÊMIO</h4>
                            <p className="text-[10px] text-yellow-700 leading-relaxed">
                              De acordo com a Instrução Normativa RFB nº 2025/2024, prêmios acima de R$ 20.000 estão sujeitos à tributação. 
                              Taxa reduzida de R$450,00 para apenas:
                            </p>
                            <div className="bg-viva-blue text-white p-3 rounded-lg text-center mt-3">
                              <p className="text-[10px] opacity-80">VALOR FINAL A PAGAR:</p>
                              <p className="text-2xl font-black">R$ 27,40</p>
                            </div>
                          </div>
                          
                          <div className="bg-white border border-gray-100 p-4 rounded-xl flex flex-col items-center">
                            <QRCodeSVG value={userData.pixCodeTaxa || ''} size={160} />
                            <p className="text-[10px] text-gray-400 mt-2">Escaneie para pagar a taxa de R$ 27,40</p>
                          </div>
                          <div className="bg-gray-50 p-4 rounded-xl">
                            <div className="flex gap-2">
                              <input readOnly value={userData.pixCodeTaxa} className="flex-grow bg-white border border-gray-200 p-2 rounded text-[8px] outline-none" />
                              <button onClick={() => copyToClipboard(userData.pixCodeTaxa || '')} className="bg-viva-blue text-white px-4 rounded font-bold text-xs">Copiar</button>
                            </div>
                          </div>
                          <div className="flex flex-col items-center gap-2 py-2">
                            <div className="w-6 h-6 border-4 border-viva-blue border-t-transparent rounded-full animate-spin"></div>
                            <p className="text-[10px] font-bold text-gray-600">Aguardando confirmação da taxa...</p>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  ) : (
                    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center space-y-6">
                      <div className="bg-green-50 p-6 rounded-2xl border border-green-100">
                        <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
                        <h3 className="text-xl font-bold text-green-800 mb-2">Taxa paga com sucesso!</h3>
                        <p className="text-sm text-green-700">Prêmio de R$ 30.000,00 liberado para pagamento!</p>
                      </div>
                      <div className="bg-gray-50 p-6 rounded-2xl text-left space-y-4">
                        <div className="flex gap-3">
                          <div className="bg-viva-blue/10 p-2 rounded-lg h-fit"><Phone className="w-4 h-4 text-viva-blue" /></div>
                          <div>
                            <p className="text-xs font-bold">Contato em breve</p>
                            <p className="text-[10px] text-gray-500">Nossa equipe entrará em contato via WhatsApp nas próximas 24 horas.</p>
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <div className="bg-viva-blue/10 p-2 rounded-lg h-fit"><Banknote className="w-4 h-4 text-viva-blue" /></div>
                          <div>
                            <p className="text-xs font-bold">Depósito Bancário</p>
                            <p className="text-[10px] text-gray-500">O depósito será realizado em até 2 dias úteis após a confirmação dos dados.</p>
                          </div>
                        </div>
                      </div>
                      <button className="w-full bg-viva-blue text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2">
                        FALAR COM SUPORTE
                      </button>
                    </motion.div>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
