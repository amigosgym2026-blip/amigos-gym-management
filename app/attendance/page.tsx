"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { supabase } from "@/lib/supabase";
import Sidebar from "@/app/components/Sidebar";

export default function AttendancePage() {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const hasScannedRef = useRef(false);

  const [profile, setProfile] = useState<any>(null);
  const [gymId, setGymId] = useState("");
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [message, setMessage] = useState("");
  const [scannerError, setScannerError] = useState("");
  const [lastScannedText, setLastScannedText] = useState("");

  useEffect(() => {
    loadUser();
    loadRecentAttendance();
  }, []);

  useEffect(() => {
    if (!profile) return;

    startScanner();

    return () => {
      stopScanner();
    };
  }, [profile]);

  const loadUser = async () => {
    const localUser = localStorage.getItem("amigos_user");

    if (!localUser) {
      window.location.href = "/login";
      return;
    }

    setProfile(JSON.parse(localUser));
  };

  const loadRecentAttendance = async () => {
    const { data } = await supabase
      .schema("amigos")
      .from("attendance_logs")
      .select("*")
      .order("attendance_time", { ascending: false })
      .limit(6);

    setRecentLogs(data || []);
  };

  const getMemberCodeFromQr = (decodedText: string) => {
    const cleanText = decodedText.trim();

    try {
      const qrData = JSON.parse(cleanText);

      return (
        qrData.member_code ||
        qrData.memberCode ||
        qrData.gym_id ||
        qrData.gymId ||
        qrData.code ||
        cleanText
      );
    } catch {
      return cleanText;
    }
  };

  const startScanner = async () => {
    if (scannerRef.current) return;

    try {
      setScannerError("");

      const scanner = new Html5Qrcode("reader");
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 15,
          qrbox: {
            width: 220,
            height: 220,
          },
          aspectRatio: 1.0,
        },
        async (decodedText) => {
          if (hasScannedRef.current) return;

          hasScannedRef.current = true;
          setLastScannedText(decodedText);

          const memberCode = getMemberCodeFromQr(decodedText);

          await stopScanner();
          await recordAttendanceByCode(memberCode);

          setTimeout(() => {
            hasScannedRef.current = false;
            startScanner();
          }, 2500);
        },
        () => {}
      );
    } catch (error) {
      console.error(error);
      setScannerError("Camera not available or permission denied.");
    }
  };

  const stopScanner = async () => {
    if (!scannerRef.current) return;

    try {
      await scannerRef.current.stop();
      await scannerRef.current.clear();
    } catch {}

    scannerRef.current = null;
  };

  const recordAttendanceByCode = async (memberCode: string) => {
    if (!memberCode.trim()) {
      setMessage("Please enter Gym ID.");
      setTimeout(() => setMessage(""), 3000);
      return;
    }

    const cleanMemberCode = memberCode.trim();

    const { data: member, error: memberError } = await supabase
      .schema("amigos")
      .from("members")
      .select("*")
      .eq("member_code", cleanMemberCode)
      .maybeSingle();

    if (memberError || !member) {
      setMessage(`Member not found: ${cleanMemberCode}`);
      setTimeout(() => setMessage(""), 3000);
      return;
    }

    const endDate = member.end_date ? new Date(member.end_date) : null;
    const now = new Date();

    if (endDate && endDate < now) {
      setMessage(`${member.full_name}'s membership is already expired.`);
      setTimeout(() => setMessage(""), 3000);
      return;
    }

    const today = new Date().toISOString().split("T")[0];

    const { data: existing } = await supabase
      .schema("amigos")
      .from("attendance_logs")
      .select("id")
      .eq("member_id", member.id)
      .gte("attendance_time", `${today}T00:00:00`)
      .lte("attendance_time", `${today}T23:59:59`)
      .limit(1);

    if (existing && existing.length > 0) {
      setMessage(`${member.full_name} already checked in today.`);
      setGymId("");
      setTimeout(() => setMessage(""), 3000);
      return;
    }

    const { error } = await supabase.schema("amigos").from("attendance_logs").insert({
      member_id: member.id,
      member_code: member.member_code,
      member_name: member.full_name,
      branch_id: member.branch_id,
      attendance_type: "TIME_IN",
      attendance_time: new Date().toISOString(),
      created_by: profile?.id,
    });

    if (error) {
      setMessage(error.message);
      setTimeout(() => setMessage(""), 3000);
      return;
    }

    setMessage(`WELCOME ${member.full_name} - TIME IN recorded`);
    setGymId("");
    await loadRecentAttendance();

    setTimeout(() => setMessage(""), 3000);
  };

  const recordManualAttendance = async () => {
    await recordAttendanceByCode(gymId);
  };

  return (
    <main className="flex min-h-screen bg-[#050505] text-white">
      <Sidebar active="Attendance" />

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-[70px] flex-col gap-3 border-b border-yellow-400/10 bg-black px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
          <div>
            <h1 className="text-xl font-black text-white sm:text-2xl">
              Attendance
            </h1>
            <p className="mt-1 text-xs text-gray-400">
              Record member time-in using QR scanner or manual Gym ID.
            </p>
          </div>

          <button
            onClick={() => (window.location.href = "/choose")}
            className="w-full rounded-lg border border-yellow-400/50 px-4 py-2 text-xs font-bold tracking-widest text-yellow-400 transition hover:bg-yellow-400 hover:text-black sm:w-auto"
          >
            BACK
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-3 md:p-4">
          <div className="grid gap-4 xl:grid-rows-[1fr_170px]">
            <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
              <div className="rounded-xl border border-yellow-400/15 bg-black p-4 shadow-[0_0_14px_rgba(250,204,21,0.04)]">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-white sm:text-lg">
                      Scan Gym ID
                    </h2>
                    <p className="text-xs text-gray-500">
                      Allow camera permission and scan the member QR.
                    </p>
                  </div>

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-yellow-400/10 text-yellow-400">
                    <ScannerIcon />
                  </div>
                </div>

                <div className="relative mx-auto h-[360px] max-w-[520px] overflow-hidden rounded-xl border border-yellow-400/20 bg-zinc-950 p-3 sm:h-[430px] xl:h-[calc(100%-72px)]">
                  <div className="absolute left-0 top-0 z-10 h-9 w-9 border-l-4 border-t-4 border-yellow-400" />
                  <div className="absolute right-0 top-0 z-10 h-9 w-9 border-r-4 border-t-4 border-yellow-400" />
                  <div className="absolute bottom-0 left-0 z-10 h-9 w-9 border-b-4 border-l-4 border-yellow-400" />
                  <div className="absolute bottom-0 right-0 z-10 h-9 w-9 border-b-4 border-r-4 border-yellow-400" />

                  <div className="pointer-events-none absolute left-0 right-0 top-1/2 z-10 h-[2px] bg-red-500 shadow-[0_0_16px_rgba(239,68,68,0.9)]" />

                  <div
                    id="reader"
                    className="h-full min-h-[300px] w-full overflow-hidden rounded-lg bg-black"
                  />
                </div>

                {scannerError && (
                  <div className="mt-2 rounded-lg border border-red-400/40 bg-red-950 px-3 py-2 text-center text-xs text-red-300">
                    {scannerError}
                  </div>
                )}
              </div>

              <div className="grid gap-4">
                <div className="rounded-xl border border-yellow-400/15 bg-black p-4 shadow-[0_0_14px_rgba(250,204,21,0.04)]">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-black text-white sm:text-lg">
                        Manual Entry
                      </h2>
                      <p className="text-xs text-gray-500">
                        Enter Gym ID if QR is not available.
                      </p>
                    </div>

                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-yellow-400/10 text-yellow-400">
                      <KeyboardIcon />
                    </div>
                  </div>

                  <label className="mb-2 block text-xs font-black text-yellow-400">
                    GYM ID
                  </label>

                  <input
                    type="text"
                    placeholder="Enter Gym ID"
                    value={gymId}
                    onChange={(e) => setGymId(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") recordManualAttendance();
                    }}
                    className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-yellow-400"
                  />

                  <button
                    onClick={recordManualAttendance}
                    className="mt-3 w-full rounded-lg bg-yellow-400 px-4 py-3 text-sm font-black tracking-widest text-black transition hover:bg-yellow-300"
                  >
                    RECORD TIME-IN
                  </button>
                </div>

                <div className="rounded-xl border border-yellow-400/15 bg-black p-4 shadow-[0_0_14px_rgba(250,204,21,0.04)]">
                  <h2 className="text-sm font-black text-white">Status</h2>

                  {message ? (
                    <div className="mt-3 rounded-lg border border-yellow-400/40 bg-zinc-950 px-4 py-3 text-sm font-bold text-yellow-400">
                      {message}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg border border-yellow-400/10 bg-zinc-950 px-4 py-3 text-sm text-gray-400">
                      Waiting for scan or manual entry.
                    </div>
                  )}

                  <div className="mt-3 rounded-lg border border-yellow-400/10 bg-zinc-950 px-4 py-3">
                    <p className="text-[11px] text-gray-500">Reminder</p>
                    <p className="mt-1 text-xs text-gray-300">
                      Members can only check in once per day. Checkout is not required.
                    </p>
                  </div>

                  <div className="mt-3 rounded-lg border border-yellow-400/10 bg-zinc-950 px-4 py-3">
                    <p className="text-[11px] text-gray-500">Logged in as</p>
                    <p className="mt-1 text-xs font-bold text-yellow-400">
                      {profile?.full_name || "Staff"}
                    </p>
                  </div>

                  {lastScannedText && (
                    <div className="mt-3 truncate rounded-lg border border-yellow-400/10 bg-zinc-950 px-4 py-3">
                      <p className="text-[11px] text-gray-500">Last scanned</p>
                      <p className="truncate text-xs text-yellow-400">
                        {lastScannedText}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-yellow-400/15 bg-black p-3 shadow-[0_0_14px_rgba(250,204,21,0.04)]">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-black text-white">
                  Recent Time-ins
                </h2>
                <p className="text-xs text-gray-500">
                  Latest {recentLogs.length} records
                </p>
              </div>

              <div className="max-h-[220px] overflow-auto rounded-lg border border-yellow-400/10 xl:max-h-[110px]">
                <table className="w-full min-w-[720px] text-xs">
                  <thead className="sticky top-0 z-20 bg-zinc-950 text-[10px] uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Name</th>
                      <th className="px-3 py-2 text-left">Gym ID</th>
                      <th className="px-3 py-2 text-left">Time</th>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentLogs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-3 py-5 text-center text-gray-500"
                        >
                          No attendance recorded yet.
                        </td>
                      </tr>
                    ) : (
                      recentLogs.slice(0, 6).map((log) => {
                        const date = new Date(log.attendance_time);

                        return (
                          <tr
                            key={log.id}
                            className="border-t border-yellow-400/10"
                          >
                            <td className="px-3 py-2 font-semibold text-white">
                              {log.member_name}
                            </td>
                            <td className="px-3 py-2 text-yellow-400">
                              {log.member_code}
                            </td>
                            <td className="px-3 py-2 text-gray-300">
                              {date.toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            <td className="px-3 py-2 text-gray-500">
                              {date.toLocaleDateString()}
                            </td>
                            <td className="px-3 py-2">
                              <span className="rounded-md bg-green-900 px-2 py-1 text-[10px] font-black text-green-300">
                                TIME IN
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function ScannerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <path d="M5 3h5v2H7v3H5V3Zm9 0h5v5h-2V5h-3V3ZM5 16h2v3h3v2H5v-5Zm12 3v-3h2v5h-5v-2h3ZM8 8h3v3H8V8Zm5 0h3v3h-3V8Zm-5 5h3v3H8v-3Zm5 5h3v-3h-3v3Zm3-5h2v2h-2v-2Z" />
    </svg>
  );
}

function KeyboardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <path d="M3 5h18v14H3V5Zm2 2v10h14V7H5Zm1 2h2v2H6V9Zm3 0h2v2H9V9Zm3 0h2v2h-2V9Zm3 0h2v2h-2V9ZM6 13h2v2H6v-2Zm3 0h8v2H9v-2Z" />
    </svg>
  );
}