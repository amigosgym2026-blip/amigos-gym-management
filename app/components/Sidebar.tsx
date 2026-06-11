"use client";

import { useEffect, useState } from "react";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";

export default function Sidebar({ active }: { active: string }) {
  const [role, setRole] = useState("");
  const [isReady, setIsReady] = useState(false);

  const [showConfirm, setShowConfirm] = useState(false);
  const [password, setPassword] = useState("");
  const [targetRoute, setTargetRoute] = useState("");
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const localUser = localStorage.getItem("amigos_user");
    const currentUser = localUser ? JSON.parse(localUser) : null;

    setRole(currentUser?.role || "");
    setIsReady(true);
  }, []);

  const logout = () => {
    localStorage.removeItem("amigos_user");
    window.location.href = "/login";
  };

  const isAdmin =
    role === "developer" || role === "owner" || role === "super_admin";

  const isBranchAdmin = role === "branch_admin";

  const menuItems = [
    { name: "Dashboard", link: "/dashboard", show: isAdmin || isBranchAdmin },
    { name: "Attendance", link: "/attendance", show: true },
    { name: "Members", link: "/members", show: true },
    { name: "Employees", link: "/employees", show: isAdmin || isBranchAdmin },
    { name: "Branches", link: "/branches", show: isAdmin },
  ];

  const handleNavigate = (link: string) => {
    const currentPath = window.location.pathname;

    const protectedPages = ["/dashboard", "/members", "/employees", "/branches"];

    if (currentPath === "/attendance" && protectedPages.includes(link)) {
      setTargetRoute(link);
      setPassword("");
      setShowConfirm(true);
      return;
    }

    window.location.href = link;
  };

  const verifyAccess = async () => {
    if (!password.trim()) {
      alert("Please enter your password.");
      return;
    }

    const localUser = localStorage.getItem("amigos_user");

    if (!localUser) {
      window.location.href = "/login";
      return;
    }

    const currentUser = JSON.parse(localUser);

    setIsChecking(true);

    const { data, error } = await supabase
      .schema("amigos")
      .from("user_profiles")
      .select("id, password_hash, is_active")
      .eq("id", currentUser.id)
      .maybeSingle();

    setIsChecking(false);

    if (error || !data) {
      alert("Unable to verify account.");
      return;
    }

    if (!data.is_active) {
      alert("Your account is inactive.");
      return;
    }

    const isValidPassword = await bcrypt.compare(password, data.password_hash);

    if (!isValidPassword) {
      alert("Invalid password.");
      return;
    }

    setShowConfirm(false);
    setPassword("");
    window.location.href = targetRoute;
  };

  if (!isReady) {
    return (
      <aside className="relative flex h-screen w-20 shrink-0 flex-col border-r border-yellow-400/10 bg-black p-3 md:w-56 md:p-4" />
    );
  }

  return (
    <aside className="relative flex h-screen w-20 shrink-0 flex-col border-r border-yellow-400/10 bg-black p-3 md:w-56 md:p-4">
      <div className="mb-8 flex flex-col items-center">
        <img
          src="/images/Amigo Logo.png"
          alt="Amigos Gym"
          className="mb-3 w-12 object-contain md:w-28"
        />

        <p className="hidden text-[10px] tracking-[0.35em] text-gray-500 md:block">
          MANAGEMENT
        </p>
      </div>

      <nav className="space-y-2">
        {menuItems
          .filter((item) => item.show)
          .map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => handleNavigate(item.link)}
              title={item.name}
              className={`flex w-full items-center justify-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold transition md:justify-start md:py-2.5 ${
                active === item.name
                  ? "bg-yellow-400 text-black"
                  : "text-gray-400 hover:bg-yellow-400/10 hover:text-yellow-400"
              }`}
            >
              <MenuIcon name={item.name} />
              <span className="hidden md:inline">{item.name}</span>
            </button>
          ))}
      </nav>

      <div className="mt-auto">
        <button
          onClick={logout}
          title="Logout"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-yellow-400/40 bg-black px-3 py-3 text-sm font-bold text-yellow-400 transition hover:bg-yellow-400 hover:text-black md:px-4"
        >
          <LogoutIcon />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
          <div className="w-full max-w-sm rounded-2xl border border-yellow-400/30 bg-[#050505] p-6 shadow-2xl">
            <h2 className="text-xl font-black text-white">Confirm Access</h2>

            <p className="mt-2 text-sm text-gray-400">
              Please enter your password to continue.
            </p>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") verifyAccess();
              }}
              placeholder="Enter password"
              className="mt-5 w-full rounded-xl border border-yellow-400/20 bg-black px-4 py-3 text-sm text-white outline-none focus:border-yellow-400"
            />

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowConfirm(false);
                  setPassword("");
                  setTargetRoute("");
                }}
                className="rounded-xl border border-gray-700 px-4 py-3 text-sm font-bold text-gray-300 transition hover:bg-zinc-900"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={verifyAccess}
                disabled={isChecking}
                className="rounded-xl bg-yellow-400 px-4 py-3 text-sm font-black text-black transition hover:bg-yellow-300 disabled:opacity-60"
              >
                {isChecking ? "Checking..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

function MenuIcon({ name }: { name: string }) {
  if (name === "Dashboard") return <DashboardIcon />;
  if (name === "Attendance") return <AttendanceIcon />;
  if (name === "Members") return <MembersIcon />;
  if (name === "Employees") return <EmployeesIcon />;
  if (name === "Branches") return <BranchesIcon />;

  return null;
}

function DashboardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor">
      <path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" />
    </svg>
  );
}

function AttendanceIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor">
      <path d="M7 2h2v2h6V2h2v2h3v18H4V4h3V2Zm13 8H4v10h16V10Zm-8 8 5-5-1.4-1.4-3.6 3.6-1.6-1.6L9 15l3 3Z" />
    </svg>
  );
}

function MembersIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor">
      <path d="M16 11c1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3 1.3 3 3 3ZM8 11c1.7 0 3-1.3 3-3S9.7 5 8 5 5 6.3 5 8s1.3 3 3 3Zm0 2c-2.7 0-6 1.3-6 4v2h12v-2c0-2.7-3.3-4-6-4Zm8 0c-.3 0-.7 0-1 .1 1.2.9 2 2.1 2 3.9v2h5v-2c0-2.7-3.3-4-6-4Z" />
    </svg>
  );
}

function EmployeesIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor">
      <path d="M12 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4Zm0 2c-3.3 0-8 1.7-8 5v1h16v-1c0-3.3-4.7-5-8-5Zm8-4V7h-3V5h3V2h2v3h3v2h-3v3h-2Z" />
    </svg>
  );
}

function BranchesIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor">
      <path d="M12 2 3 7v15h7v-6h4v6h7V7l-9-5Zm7 18h-3v-6H8v6H5V8.2l7-3.9 7 3.9V20Z" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor">
      <path d="M10 17v-3H3v-4h7V7l5 5-5 5Zm2-15h9v20h-9v-2h7V4h-7V2Z" />
    </svg>
  );
}