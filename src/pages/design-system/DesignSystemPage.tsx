import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import { Search, Mail } from 'lucide-react';

export const DesignSystemPage: React.FC = () => {
  const [inputValue, setInputValue] = useState('Abidjan - Résidence Les Palmiers');
  const [inputErrorValue, setInputErrorValue] = useState('contact@invalide');

  const colors = [
    { label: 'Brand', hex: '#0071D7', bg: 'bg-[#0071D7]', text: 'text-white' },
    { label: 'Accent', hex: '#FC5A0F', bg: 'bg-[#FC5A0F]', text: 'text-white' },
    { label: 'Navy', hex: '#002B60', bg: 'bg-[#002B60]', text: 'text-white' },
    { label: 'Slate 900', hex: '#0F172A', bg: 'bg-slate-900', text: 'text-white' },
    { label: 'Slate 600', hex: '#475569', bg: 'bg-slate-600', text: 'text-white' },
    { label: 'Slate 200', hex: '#E2E8F0', bg: 'bg-slate-200', text: 'text-slate-800' },
    { label: 'Slate 50', hex: '#F8FAFC', bg: 'bg-slate-50', text: 'text-slate-800' },
    { label: 'White', hex: '#FFFFFF', bg: 'bg-white', text: 'text-slate-800 border' },
  ];

  const statusColors = [
    { label: 'Soldé', hex: '#16A34A', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { label: 'Partiel', hex: '#F59E0B', bg: 'bg-amber-50 text-amber-700 border-amber-200' },
    { label: 'En retard', hex: '#DC2626', bg: 'bg-red-50 text-red-700 border-red-200' },
    { label: 'À échoir', hex: '#64748B', bg: 'bg-slate-100 text-slate-700 border-slate-200' },
    { label: 'À verser', hex: '#FC5A0F', bg: 'bg-orange-50 text-orange-700 border-orange-200' },
    { label: 'Versé', hex: '#475569', bg: 'bg-slate-100 text-slate-700 border-slate-200' },
  ];

  const pieData = [
    { name: 'Encaissé', value: 4850000, color: '#0071D7' },
    { name: 'Impayé', value: 380000, color: '#FC5A0F' },
    { name: 'Solde', value: 650000, color: '#94A3B8' },
  ];

  const cashflowData = [
    { mois: 'Nov', encaisse: 4200000, reverse: 3780000 },
    { mois: 'Déc', encaisse: 5100000, reverse: 4590000 },
    { mois: 'Jan', encaisse: 4800000, reverse: 4320000 },
    { mois: 'Fév', encaisse: 5250000, reverse: 4725000 },
    { mois: 'Mar', encaisse: 5600000, reverse: 5040000 },
    { mois: 'Avr', encaisse: 5880000, reverse: 5292000 },
  ];

  const barData = [
    { mois: 'Nov', attendu: 4500000, percu: 4200000 },
    { mois: 'Déc', attendu: 5200000, percu: 5100000 },
    { mois: 'Jan', attendu: 5000000, percu: 4800000 },
    { mois: 'Fév', attendu: 5300000, percu: 5250000 },
    { mois: 'Mar', attendu: 5700000, percu: 5600000 },
    { mois: 'Avr', attendu: 6000000, percu: 5880000 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-8">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="border-b border-slate-200 pb-4">
          <h1 className="text-2xl font-semibold text-slate-900 tracking-normal">
            Design system
          </h1>
        </div>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Couleurs</h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {colors.map((c) => (
              <div key={c.label} className="border border-slate-200 bg-white rounded-lg p-2.5 space-y-2 shadow-xs">
                <div className={`h-12 w-full rounded-md ${c.bg}`} />
                <div>
                  <div className="text-[13px] font-medium text-slate-900 truncate">{c.label}</div>
                  <div className="text-[12px] text-slate-600 tabular-nums">{c.hex}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
            {statusColors.map((s) => (
              <div key={s.label} className={`border rounded-lg p-2.5 text-left shadow-xs ${s.bg}`}>
                <div className="text-[13px] font-medium">{s.label}</div>
                <div className="text-[12px] opacity-80 tabular-nums">{s.hex}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Typographie</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Échelle</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-[13px] text-slate-600">24px / 600</span>
                  <span className="text-2xl font-semibold text-slate-900">Tableau de bord</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-[13px] text-slate-600">18px / 600</span>
                  <span className="text-lg font-semibold text-slate-900">Derniers encaissements</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-[13px] text-slate-600">15px / 600</span>
                  <span className="text-[15px] font-semibold text-slate-900">Résidence Les Palmiers</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-[13px] text-slate-600">15px / 400</span>
                  <span className="text-[15px] text-slate-700">Bail actif · 24 mois</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[13px] text-slate-600">13px / 500</span>
                  <span className="text-[13px] font-medium text-slate-600">Loyer mensuel</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Montants</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="border border-slate-200 rounded-lg p-4 bg-white space-y-2">
                  <div className="flex justify-between items-center text-[13px] text-slate-600 border-b border-slate-100 pb-2">
                    <span>Libellé</span>
                    <span className="text-right">Montant</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-slate-700">Loyer Mars · Apt A12</span>
                    <span className="tabular-nums text-right font-medium text-slate-900">180 000 FCFA</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-slate-700">Loyer Mars · Villa B4</span>
                    <span className="tabular-nums text-right font-medium text-slate-900">450 000 FCFA</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-slate-700">Honoraires (10%)</span>
                    <span className="tabular-nums text-right font-medium text-[#FC5A0F]">63 000 FCFA</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px] border-t border-slate-100 pt-2">
                    <span className="font-semibold text-slate-900">Total net</span>
                    <span className="tabular-nums text-right font-semibold text-emerald-700">567 000 FCFA</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Composants</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Boutons</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button variant="default">Principal</Button>
                  <Button variant="accent">Action</Button>
                  <Button variant="secondary">Secondaire</Button>
                  <Button variant="outline">Contour</Button>
                  <Button variant="destructive">Supprimer</Button>
                  <Button variant="ghost">Fantôme</Button>
                </div>
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                  <Button size="sm">Petit</Button>
                  <Button size="default">Standard</Button>
                  <Button size="lg">Grand</Button>
                  <Button disabled>Désactivé</Button>
                  <Button isLoading>Chargement</Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Champs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input
                  label="Recherche de bien"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  prefixIcon={<Search className="w-4 h-4" />}
                />
                <Input
                  label="Adresse email"
                  value={inputErrorValue}
                  onChange={(e) => setInputErrorValue(e.target.value)}
                  prefixIcon={<Mail className="w-4 h-4" />}
                  error="Format d'adresse e-mail invalide"
                />
                <Input
                  label="Montant du loyer"
                  defaultValue="250 000"
                  className="tabular-nums text-right"
                  suffix={<span className="text-[13px] text-slate-600 font-medium">FCFA</span>}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Badges</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="solde">Soldé</Badge>
                  <Badge variant="partiel">Partiel</Badge>
                  <Badge variant="retard">En retard</Badge>
                  <Badge variant="a_echoir">À échoir</Badge>
                  <Badge variant="a_verser">À verser</Badge>
                  <Badge variant="verse">Versé</Badge>
                  <Badge variant="neutre">Clôturé</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>KPI</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="border border-slate-200 rounded-lg p-4 bg-white space-y-1">
                  <div className="text-[13px] text-slate-600 font-medium">Loyers encaissés</div>
                  <div className="text-2xl font-semibold tabular-nums text-slate-900 text-right">
                    4 850 000 FCFA
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Graphiques</h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle>Recouvrement</CardTitle>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val) => [
                        `${Number(val || 0).toLocaleString('fr-FR')} FCFA`,
                        '',
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex items-center justify-center gap-4 text-[13px] text-slate-600 mt-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0071D7]" />
                    <span>Encaissé</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FC5A0F]" />
                    <span>Impayé</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]" />
                    <span>Solde</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Encaissements / versements</CardTitle>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cashflowData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="areaBlue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0071D7" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#0071D7" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="mois" stroke="#475569" fontSize={12} tickLine={false} />
                    <YAxis
                      stroke="#475569"
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`}
                    />
                    <RechartsTooltip
                      formatter={(val) => [
                        `${Number(val || 0).toLocaleString('fr-FR')} FCFA`,
                        '',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="encaisse"
                      name="Encaissé"
                      stroke="#0071D7"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#areaBlue)"
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="reverse"
                      name="Reversé"
                      stroke="#64748B"
                      strokeWidth={1.5}
                      fill="none"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Attendu vs perçu</CardTitle>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="mois" stroke="#475569" fontSize={12} tickLine={false} />
                    <YAxis
                      stroke="#475569"
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`}
                    />
                    <RechartsTooltip
                      formatter={(val) => [
                        `${Number(val || 0).toLocaleString('fr-FR')} FCFA`,
                        '',
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: '13px' }} />
                    <Bar dataKey="attendu" name="Attendu" fill="#CBD5E1" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="percu" name="Perçu" fill="#0071D7" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </div>
  );
};
