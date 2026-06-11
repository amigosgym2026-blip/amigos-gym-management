"use client";

import { useState } from "react";
import bcrypt from "bcryptjs";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async () => {
    const loginUsername = username.trim().toLowerCase();

    const { data: user, error } = await supabase
      .schema("amigos")
      .from("user_profiles")
      .select("id, username, password_hash, full_name, role, branch_id, is_active")
      .ilike("username", loginUsername)
      .maybeSingle();

    console.log("LOGIN USER:", user);
    console.log("LOGIN ERROR:", error);

    if (error || !user) {
      alert("Username not found.");
      return;
    }

    if (!user.password_hash) {
      alert("Password hash is missing for this account.");
      return;
    }

    if (!user.is_active) {
      alert("This account is inactive.");
      return;
    }

    const passwordMatch = await bcrypt.compare(password.trim(), user.password_hash);

    console.log("PASSWORD MATCH:", passwordMatch);

    if (!passwordMatch) {
      alert("Invalid password.");
      return;
    }

    localStorage.setItem(
      "amigos_user",
      JSON.stringify({
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        branch_id: user.branch_id,
      })
    );

    router.push("/choose");
  };

  return (
    <main
      className=" flex min-h-screen items-center justify-center
                  bg-black bg-cover bg-center bg-no-repeat
                  px-4 sm:px-6 md:px-10 lg:justify-end lg:pr-24 xl:pr-32
                "
      style={{ backgroundImage: "url('/images/Amigos Login BG.png')" }}
    >
      <div className="w-full max-w-[390px] rounded-[24px] overflow-hidden border-2 border-yellow-400 bg-white shadow-2xl lg:mr-10">
      <div className="bg-black px-6 py-7 text-center">
          <h1 className="text-2xl font-black italic tracking-wider text-yellow-400 sm:text-3xl">
            WELCOME BACK
          </h1>
          <p className="mt-3 text-xs tracking-[0.25em] text-white">
            BRANCH MANAGEMENT LOGIN
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLogin();
          }}
          className="space-y-4 p-5 sm:p-7"
        >
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-xl border border-gray-400 px-4 py-3 text-black outline-none focus:border-yellow-400 sm:px-5 sm:py-4"
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-gray-400 px-4 py-3 text-black outline-none focus:border-yellow-400 sm:px-5 sm:py-4"
          />

          <button
            type="submit"
            className="w-full rounded-xl bg-yellow-400 py-3 font-black italic tracking-[0.15em] text-black transition hover:bg-yellow-300 sm:py-4 sm:tracking-[0.25em]"
          >
            LOGIN
          </button>
        </form>

        <div className="bg-black py-5 text-center">
          <p className="text-yellow-400 text-sm font-black tracking-[0.25em]">
            SECURE ACCESS
          </p>
        </div>
      </div>
    </main>
  );
}