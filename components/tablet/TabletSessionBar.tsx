'use client';

import React, { useState } from 'react';
import { TabletUserSession } from '@/types/matrix';
import { Mail, LogOut, Check, User } from 'lucide-react';

interface TabletSessionBarProps {
  user: TabletUserSession | null;
  knownOwners: string[];
  sharePointConfigured: boolean;
  onSetUser: (session: TabletUserSession) => void;
  onClearUser: () => void;
}

export function TabletSessionBar({
  user,
  knownOwners,
  sharePointConfigured,
  onSetUser,
  onClearUser,
}: TabletSessionBarProps) {
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(user?.email || '');
  const [name, setName] = useState(user?.name || '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) return;

    // Infer readable name from email local part if user didn't pick one
    const inferredName =
      name.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());

    onSetUser({
      email: cleanEmail,
      name: inferredName,
      authSource: sharePointConfigured ? 'microsoft365' : 'tablet-local',
    });
    setEditing(false);
  };

  return (
    <div className="no-print border-b border-[#E5E5E0] bg-white px-6 py-2.5 md:px-10">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-[12px]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.05em] uppercase">
            <span
              className={`h-2 w-2 ${
                sharePointConfigured ? 'bg-[#17603B]' : 'bg-[#9A6700]'
              }`}
            />
            <span className="text-[#111111]">
              {sharePointConfigured
                ? 'SharePoint Conectado'
                : 'SharePoint Pendiente (.env.local)'}
            </span>
          </span>

          <span className="text-[#D4D4CE]">|</span>

          {user && !editing ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-[#111111]">
                <User className="h-3.5 w-3.5 text-[#52524E]" />
                <strong className="font-medium">{user.name}</strong>
              </span>
              <span className="font-mono text-[11px] text-[#52524E]">
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => {
                  setEmail(user.email);
                  setName(user.name);
                  setEditing(true);
                }}
                className="border border-[#D4D4CE] px-2.5 py-1 font-mono text-[10px] uppercase text-[#111111] hover:border-[#111111]"
              >
                Cambiar usuario
              </button>
              <button
                type="button"
                onClick={onClearUser}
                className="inline-flex items-center gap-1 px-2 py-1 font-mono text-[10px] text-[#84847E] uppercase hover:text-[#C8281C]"
                title="Cerrar sesión en esta tablet"
              >
                <LogOut className="h-3 w-3" /> Salir
              </button>
            </div>
          ) : !editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex min-h-[36px] items-center gap-2 border border-[#111111] bg-white px-3 py-1.5 font-mono text-[11px] text-[#111111] uppercase transition-colors hover:bg-[#111111] hover:text-white"
            >
              <Mail className="h-3.5 w-3.5" />
              Identificar correo en esta tablet
            </button>
          ) : (
            <form
              onSubmit={handleSave}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu.correo@empresa.com"
                className="min-h-[38px] w-56 border border-[#111111] px-2.5 py-1 font-mono text-[12px] text-[#111111] focus:outline-none"
              />
              <select
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[38px] border border-[#D4D4CE] bg-white px-2.5 py-1 text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
              >
                <option value="">Responsable (opcional)...</option>
                {knownOwners.map((owner) => (
                  <option key={owner} value={owner}>
                    {owner}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1 border border-[#111111] bg-[#111111] px-3 py-1 font-mono text-[11px] text-white uppercase hover:bg-white hover:text-[#111111]"
              >
                <Check className="h-3.5 w-3.5" /> Confirmar
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[38px] px-2 font-mono text-[10.5px] text-[#84847E] uppercase hover:text-[#111111]"
              >
                Cancelar
              </button>
            </form>
          )}
        </div>

        <div className="font-mono text-[10.5px] text-[#84847E]">
          {user
            ? 'Cada edición registra tu correo y marca de tiempo'
            : 'Modo tablet · Identifícate para filtrar Mis Hallazgos y firmar cambios'}
        </div>
      </div>
    </div>
  );
}
