"use client";

import { useEffect, useState } from "react";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";

export default function ChoosePage() {
  const [user, setUser] = useState<any>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const localUser = localStorage.getItem("amigos_user");

    if (!localUser) {
      window.location.href = "/login";
      return;
    }

    setUser(JSON.parse(localUser));
  }, []);

  const logout = () => {
    localStorage.removeItem("amigos_user");
    window.location.href = "/login";
  };

  const openDashboardConfirm = () => {
    setConfirmPassword("");
    setShowConfirmModal(true);
  };

  const confirmDashboardAccess = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user?.id) {
      alert("Session expired. Please login again.");
      logout();
      return;
    }

    setIsChecking(true);

    const { data: profileData, error } = await supabase
      .schema("amigos")
      .from("user_profiles")
      .select("id, username, password_hash, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (error || !profileData) {
      setIsChecking(false);
      alert("Unable to verify account.");
      return;
    }

    if (!profileData.is_active) {
      setIsChecking(false);
      alert("This account is inactive.");
      return;
    }

    const isPasswordValid = await bcrypt.compare(
      confirmPassword,
      profileData.password_hash
    );

    if (!isPasswordValid) {
      setIsChecking(false);
      alert("Invalid password.");
      return;
    }

    setIsChecking(false);
    setShowConfirmModal(false);
    window.location.href = "/dashboard";
  };

  return (
    <main className="h-screen overflow-hidden bg-[#050505] text-white">
      <div className="relative flex h-screen items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#050505_0%,#050505_63%,#facc15_63%,#facc15_100%)] px-6">
        <div className="pointer-events-none absolute left-10 top-10 h-72 w-72 opacity-10">
          <img
            src="/images/Amigo Logo.png"
            alt="Watermark"
            className="h-full w-full object-contain"
          />
        </div>

        <div className="relative w-full max-w-4xl rounded-3xl border border-yellow-400/40 bg-black/95 p-8 shadow-[0_0_35px_rgba(250,204,21,0.18)]">
          <div className="mb-7 text-center">
            <img
              src="/images/Amigo Logo.png"
              alt="Amigos Gym"
              className="mx-auto mb-3 w-36 object-contain drop-shadow-[0_0_18px_rgba(250,204,21,0.45)]"
            />

            <h1 className="text-3xl font-black italic text-yellow-400">
              WELCOME BACK
            </h1>

            <p className="mt-2 text-xs font-bold tracking-[0.25em] text-gray-400">
              CHOOSE OPTION
            </p>

            <p className="mt-3 text-sm font-semibold text-yellow-400">
              {user?.full_name}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <OptionCard
              title="Dashboard"
              description="Manage members, branches, reports, and sales."
              buttonText="OPEN DASHBOARD"
              onClick={openDashboardConfirm}
              icon={<DashboardIcon />}
            />

            <OptionCard
              title="Attendance Scanner"
              description="Scan QR or manually record member time-in."
              buttonText="OPEN SCANNER"
              onClick={() => (window.location.href = "/attendance")}
              icon={<ScannerIcon />}
            />
          </div>

          <div className="mt-6 text-center">
            <button
              onClick={logout}
              className="rounded-xl border border-yellow-400/50 bg-black px-7 py-2.5 text-sm font-bold tracking-widest text-yellow-400 transition hover:bg-yellow-400 hover:text-black"
            >
              LOG OUT
            </button>
          </div>
        </div>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4">
          <div className="w-full max-w-sm rounded-2xl border border-yellow-400/40 bg-black p-6 shadow-[0_0_35px_rgba(250,204,21,0.2)]">
            <div className="mb-5 text-center">
              <h2 className="text-2xl font-black italic text-yellow-400">
                CONFIRM ACCESS
              </h2>

              <p className="mt-2 text-xs text-gray-400">
                Re-enter password to open dashboard.
              </p>
            </div>

            <form onSubmit={confirmDashboardAccess} className="space-y-4">
              <input
                type="text"
                value={user?.username || ""}
                readOnly
                className="w-full rounded-xl border border-gray-700 bg-zinc-900 px-4 py-3 text-sm text-gray-400 outline-none"
              />

              <input
                type="password"
                placeholder="Enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoFocus
                className="w-full rounded-xl border border-gray-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-yellow-400"
              />

              <button
                type="submit"
                disabled={isChecking}
                className="w-full rounded-xl bg-yellow-400 px-4 py-3 text-sm font-black tracking-widest text-black transition hover:bg-yellow-300 disabled:opacity-60"
              >
                {isChecking ? "CHECKING..." : "CONFIRM"}
              </button>

              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="w-full rounded-xl border border-yellow-400 px-4 py-3 text-sm font-bold tracking-widest text-yellow-400 transition hover:bg-yellow-400 hover:text-black"
              >
                CANCEL
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function OptionCard({
  title,
  description,
  buttonText,
  onClick,
  icon,
}: {
  title: string;
  description: string;
  buttonText: string;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-yellow-400/30 bg-zinc-950/70 p-6 text-center shadow-[0_0_22px_rgba(250,204,21,0.08)] transition hover:border-yellow-400 hover:bg-zinc-950">
      <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-yellow-400/40 bg-black text-yellow-400">
        {icon}
      </div>

      <h2 className="text-xl font-black uppercase text-white">{title}</h2>

      <p className="mx-auto mt-2 min-h-[42px] max-w-xs text-sm text-gray-400">
        {description}
      </p>

      <button
        onClick={onClick}
        className="mt-5 w-full rounded-xl bg-yellow-400 px-4 py-3 text-sm font-black tracking-widest text-black transition hover:bg-yellow-300"
      >
        {buttonText}
      </button>
    </div>
  );
}

function DashboardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-10 w-10" fill="currentColor">
      <path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" />
    </svg>
  );
}

function ScannerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-10 w-10" fill="currentColor">
      <path d="M17 2H7c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2ZM7 4h10v16H7V4Zm2 3h2v2H9V7Zm4 0h2v2h-2V7Zm-4 4h2v2H9v-2Zm4 4h2v2h-2v-2Zm-4 0h2v2H9v-2Zm4-4h2v2h-2v-2Z" />
    </svg>
  );
}