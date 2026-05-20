"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";

// --- Constants
const MAX_NAME_COUNT = 10;
const DEFAULT_PRESENT_COUNT = 3;

const HIDE = {
  subtitle: true,
  suggestionChips: true,
  micNotice: true,
  categoryShortcuts: true,
} as const;

// --- Categories of pets
const CATEGORIES = [
  { label: "สุนัข", slug: "dogs", emoji: "🐶" },
  { label: "แมว", slug: "cats", emoji: "🐱" },
  { label: "นก", slug: "birds", emoji: "🐦" },
  { label: "ปลา", slug: "fish", emoji: "🐠" },
  { label: "แฮมเตอร์", slug: "hamsters", emoji: "🐹" },
];

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

// Endpoint interpreting AI commands – falls back to local API route
const INTERPRET_ENDPOINT =
  process.env.NEXT_PUBLIC_INTERPRET_ENDPOINT || "/api/interpret";

const useAuth = () => ({
  user: { id: "demo_user", name: "ผู้ใช้งาน" },
  loading: false,
});

import { supabase } from "@/lib/supabase";

// Types used throughout the component
interface VoiceCommand {
  keywords: string[];
  action: () => void;
  description: string;
}
interface Pet {
  id: string;
  name: string;
  species: string;
  breed: string;
}
interface PetNamingState {
  isActive: boolean;
  step:
    | "species"
    | "gender"
    | "personality"
    | "style"
    | "meaning"
    | "language"
    | "generating"
    | "presenting";
  species: string;
  gender: string;
  personality: string;
  style: string;
  meaning: string;
  language: string;
  suggestedNames: string[];
  currentNameIndex: number;
  nameExplanations: string[];
  rejectedNames: string[];
  preferences: string[];
}
interface ConversationContext {
  lastTopic: string;
  userPreferences: string[];
  sessionHistory: string[];
  currentMood: "friendly" | "helpful" | "excited" | "calm";
}
type OrderStatus = "pending" | "paid" | "cancelled";

// Colors with order statuses
const STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "bg-yellow-500/20 text-yellow-200",
  paid: "bg-green-500/20 text-green-200",
  cancelled: "bg-red-500/20 text-red-200",
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-white text-xl sm:text-2xl font-semibold mb-3">
        {title}
      </h2>
      {children}
    </section>
  );
}

function PetCard({ pet }: { pet: any }) {
  const age = pet.birthdate
    ? Math.floor(
        (new Date().getTime() - new Date(pet.birthdate).getTime()) /
          (1000 * 60 * 60 * 24 * 365)
      )
    : null;
  return (
    <div className="bg-white/15 rounded-2xl p-4 border border-white/20">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-2xl">
          {pet.species === "สุนัข" || pet.species === "dog"
            ? "🐕"
            : pet.species === "แมว" || pet.species === "cat"
            ? "🐱"
            : pet.species === "นก" || pet.species === "bird"
            ? "🐦"
            : pet.species === "ปลา" || pet.species === "fish"
            ? "🐠"
            : pet.species === "แฮมเตอร์" || pet.species === "hamster"
            ? "🐹"
            : "🐾"}
        </div>
        <div className="flex-1">
          <h3 className="text-white font-medium">{pet.name}</h3>
          <p className="text-white/70 text-sm">
            {pet.species} {pet.breed && `• ${pet.breed}`} {age && `• ${age} ปี`}
          </p>
          {pet.weight_kg && (
            <p className="text-white/60 text-xs">{pet.weight_kg} กก.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function OrderCard({
  order,
}: {
  order: {
    id: string;
    total_amount: number;
    created_at: string;
    status: OrderStatus;
    order_items: Array<{
      product_name: string;
      quantity: number;
      price: number;
    }>;
  };
}) {
  // Format a date string into Thai format
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const statusColor =
    STATUS_COLOR[order.status] ?? "bg-gray-500/20 text-gray-200";

  return (
    <div className="bg-white/10 rounded-2xl p-4 border border-white/15">
      <div className="flex justify-between items-start mb-3">
        <div>
          <p className="text-white font-medium">
            {Number(order.total_amount).toLocaleString()} บาท
          </p>
          <p className="text-white/60 text-sm">
            {formatDate(order.created_at)}
          </p>
        </div>
        <span className={`px-2 py-1 rounded-full text-xs ${statusColor}`}>
          {order.status === "pending"
            ? "รอชำระ"
            : order.status === "paid"
            ? "ชำระแล้ว"
            : "ยกเลิก"}
        </span>
      </div>
      <div className="space-y-1">
        {order.order_items.slice(0, 2).map((item: any, i: number) => (
          <p key={i} className="text-white/70 text-sm">
            {item.product_name} × {item.quantity}
          </p>
        ))}
        {order.order_items.length > 2 && (
          <p className="text-white/50 text-xs">
            และอีก {order.order_items.length - 2} รายการ
          </p>
        )}
      </div>
    </div>
  );
}

function ProductGrid({
  items,
  onOpen,
}: {
  items: Array<{
    id: string;
    name: string;
    price: number;
    image_url: string | null;
  }>;
  onOpen: (id: string) => void;
}) {
  if (!items?.length) return null;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {items.map((p) => (
        <button
          key={p.id}
          onClick={() => onOpen(p.id)}
          className="group text-left rounded-2xl overflow-hidden bg-white/10 border border-white/15 hover:bg-white/15 transition"
        >
          <div className="aspect-[4/3] w-full overflow-hidden bg-white/5">
            {p.image_url ? (
              <img
                src={p.image_url}
                alt={p.name}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/40">
                No image
              </div>
            )}
          </div>
          <div className="p-3">
            <div className="text-white/95 text-sm line-clamp-2">{p.name}</div>
            <div className="text-white/70 text-sm mt-1">
              {Number.isFinite(p.price)
                ? `${Number(p.price).toLocaleString()} บาท`
                : "-"}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
//เมื่อ api ใช้ไม่ได้จะเอาชื่อพวกนี้ไปตอบแทน
const LOCAL_NAME_DATABASE: Record<
  string,
  Record<string, { name: string; explanation: string }[]>
> = {
  dog: {
    male: [
      { name: "เจ้าตูบ", explanation: "ชื่อพื้นฐานที่ฟังดูเป็นกันเอง" },
      { name: "ดอลลี", explanation: "น่ารักและจำง่าย" },
      { name: "โอเล่", explanation: "สื่อถึงความสนุกสนาน" },
    ],
    female: [
      { name: "น้ำตาล", explanation: "สีขนหวานเหมือนน้ำตาล" },
      { name: "พิงค์กี้", explanation: "น่ารักแบบผู้หญิง" },
      { name: "มะลิ", explanation: "หอมหวานและอ่อนโยน" },
    ],
  },
  cat: {
    male: [
      { name: "เสือ", explanation: "เปรียบเหมือนนักล่า" },
      { name: "โทมัส", explanation: "ขี้เล่นและซุกซน" },
      { name: "เจ้าดาว", explanation: "แวววาวดั่งดวงดาว" },
    ],
    female: [
      { name: "มิลค์กี้", explanation: "สีขาวนุ่มเหมือนนม" },
      { name: "ข้าวหอม", explanation: "นุ่มนวลและหอม" },
      { name: "ลิซ่า", explanation: "ทันสมัยและเก๋ไก๋" },
    ],
  },
  bird: {
    male: [
      { name: "ซูเปอร์", explanation: "บินได้เร็วประหนึ่งฮีโร่" },
      { name: "ฟ้าใส", explanation: "สื่อถึงท้องฟ้า" },
      { name: "ปีกเงิน", explanation: "ปีกสวยเป็นประกาย" },
    ],
    female: [
      { name: "นกน้อย", explanation: "ตัวเล็กน่ารัก" },
      { name: "ปริ้นเซส", explanation: "เหมือนเจ้าหญิง" },
      { name: "ทิฟฟี่", explanation: "สดใสและขี้เล่น" },
    ],
  },
  fish: {
    male: [
      { name: "บับเบิล", explanation: "ฟองอากาศน่ารัก" },
      { name: "เจ้าฟิน", explanation: "ว่ายน้ำเก่ง" },
      { name: "บลู", explanation: "สีฟ้าสวย" },
    ],
    female: [
      { name: "ไข่มุก", explanation: "งดงามราวไข่มุก" },
      { name: "ซินเดอเรลล่า", explanation: "เหมือนนิทาน" },
      { name: "คู่น้ำ", explanation: "เพื่อนกับสายน้ำ" },
    ],
  },
  hamster: {
    male: [
      { name: "จิ๋วแจ๋ว", explanation: "ตัวเล็กและคล่องแคล่ว" },
      { name: "โมจิ", explanation: "นิ่มน่ากอด" },
      { name: "ไมโล", explanation: "สีน้ำตาลน่ารัก" },
    ],
    female: [
      { name: "บัตเตอร์", explanation: "นุ่มนวลเหมือนเนย" },
      { name: "ฟูฟู", explanation: "ขนนุ่มฟู" },
      { name: "ชีสซี่", explanation: "รักชีส" },
    ],
  },
};

function generatePetNamesLocally(
  species: string,
  gender: string,
  count: number
): { names: string[]; explanations: string[] } {
  // Normalise species to internal keys
  const map: Record<string, string> = {
    สุนัข: "dog",
    หมา: "dog",
    dog: "dog",
    dogs: "dog",
    แมว: "cat",
    cat: "cat",
    cats: "cat",
    นก: "bird",
    bird: "bird",
    birds: "bird",
    ปลา: "fish",
    fish: "fish",
    fishes: "fish",
    แฮมเตอร์: "hamster",
    hamster: "hamster",
    hamsters: "hamster",
  };
  const speciesKey = map[species] ?? "cat";
  const genderKey =
    gender.includes("เมีย") || gender.toLowerCase().includes("female")
      ? "female"
      : "male";
  const list = LOCAL_NAME_DATABASE[speciesKey]?.[genderKey] ?? [];
  // If the list is empty, fallback to cat names
  const fallbackList = LOCAL_NAME_DATABASE.cat[genderKey];
  const pool = list.length ? list : fallbackList;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, clamp(count, 1, MAX_NAME_COUNT));
  return {
    names: selected.map((n) => n.name),
    explanations: selected.map((n) => n.explanation),
  };
}

export default function SmartVoiceAssistant() {
  const router = useRouter();
  const pathname = usePathname();
  const safePush = useCallback(
    (to: string) => {
      if (pathname !== to) router.push(to);
    },
    [router, pathname]
  );

  // ----- STATE -----
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  type SpeechRec = any;
  const [recognition, setRecognition] = useState<SpeechRec | null>(null);

  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    message: string;
    action: () => void;
  } | null>(null);

  const [userPets, setUserPets] = useState<Pet[]>([]);
  const [dataLoaded, setDataLoaded] = useState(false);

  const [petNamingState, setPetNamingState] = useState<PetNamingState>({
    isActive: false,
    step: "species",
    species: "",
    gender: "",
    personality: "",
    style: "",
    meaning: "",
    language: "",
    suggestedNames: [],
    currentNameIndex: 0,
    nameExplanations: [],
    rejectedNames: [],
    preferences: [],
  });

  const [conversationContext, setConversationContext] =
    useState<ConversationContext>({
      lastTopic: "",
      userPreferences: [],
      sessionHistory: [],
      currentMood: "friendly",
    });

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [systemReady, setSystemReady] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [currentStep, setCurrentStep] = useState<
    "loading" | "permission" | "ready" | "error"
  >("loading");

  // ----- REFS -----
  const listeningRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const microphoneRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const initializedRef = useRef(false);
  const welcomedRef = useRef(false);
  const muteUntilRef = useRef(0);
  const audioLevelRef = useRef(0);
  const levelRef = useRef(0);

  //  กัน loop retry รัว ๆ
  const netFailCountRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);

  //  เก็บสถานะออนไลน์
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const inputRef = useRef<HTMLInputElement>(null);

  const { user, loading } = useAuth();

  type DBProduct = {
    id: string;
    name: string;
    description: string | null;
    price: number;
    image_url: string | null;
    brand_id: string | null;
    category_id: string | null;
    subcategory: string | null;
  };
  type HomeFeed = {
    buyAgain: DBProduct[];
    frequent: DBProduct[];
    bySpecies: DBProduct[];
    wishlist: DBProduct[];
    fullName?: string;
    userProfile?: {
      full_name?: string;
      ai_credits?: number;
    };
    pets: Array<{
      name: string;
      species: string;
      breed?: string | null;
      birthdate?: string | null;
      weight_kg?: number | null;
      preferred_food_brand?: string | null;
    }>;
    recentOrders: Array<{
      id: string;
      total_amount: number;
      created_at: string;
      status: OrderStatus;
      order_items: Array<{
        product_id: string;
        quantity: number;
        product_name: string;
        price: number;
      }>;
    }>;
    cartItemCount: number;
  };

  const [homeFeed, setHomeFeed] = useState<HomeFeed>({
    buyAgain: [],
    frequent: [],
    bySpecies: [],
    wishlist: [],
    userProfile: undefined,
    pets: [],
    recentOrders: [],
    cartItemCount: 0,
  });

  const updateContext = useCallback(
    (
      topic: string,
      userInput: string,
      mood: ConversationContext["currentMood"] = "friendly"
    ) => {
      setConversationContext((prev) => ({
        ...prev,
        lastTopic: topic,
        sessionHistory: [...prev.sessionHistory.slice(-10), userInput],
        currentMood: mood,
      }));
    },
    []
  );

  const interpret = useCallback(
    async (text: string, context?: any) => {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 15000);
        const res = await fetch(INTERPRET_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            text,
            context: {
              lastTopic: conversationContext.lastTopic,
              petNamingActive: petNamingState.isActive,
              phase: petNamingState.isActive ? "pet_naming" : "general",
              step: petNamingState.step,
              known: {
                species: petNamingState.species,
                gender: petNamingState.gender,
                personality: petNamingState.personality,
                style: petNamingState.style,
                meaning: petNamingState.meaning,
                language: petNamingState.language,
              },
              ...context,
            },
          }),
        });
        clearTimeout(t);
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        return {
          intent: data.intent || "CHAT",
          slots: data.slots || {},
          say: data.say || "",
          need_confirmation: !!data.need_confirmation,
          missing: Array.isArray(data.missing) ? data.missing : [],
          confidence: typeof data.confidence === "number" ? data.confidence : 0,
        };
      } catch (e) {
        return {
          intent: "CHAT",
          slots: {},
          say: "ขออีกครั้งได้มั้ยครับ",
          need_confirmation: false,
          missing: [],
          confidence: 0,
        };
      }
    },
    [conversationContext.lastTopic, petNamingState.isActive]
  );

  const speakText = useCallback((text: string, callback?: () => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      if (callback) callback();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const thaiVoice = voices.find(
        (voice) => voice.lang.includes("th") || voice.lang.includes("TH")
      );
      if (thaiVoice) {
        utterance.voice = thaiVoice;
        utterance.lang = "th-TH";
      } else {
        utterance.lang = "en-US";
      }
      utterance.rate = 0.8;
      utterance.pitch = 1.0;
      utterance.volume = 0.9;
      utterance.onstart = () => {
        setIsSpeaking(true);
        muteUntilRef.current = Date.now() + 1200;
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        if (callback) setTimeout(callback, 500);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        if (callback) callback();
      };
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      setIsSpeaking(false);
      if (callback) callback();
    }
  }, []);

  // Stop speech synthesis
  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      } catch (error) {
        console.error("Error stopping speech:", error);
      }
    }
  }, []);

  const generatePetNamesWithAI = useCallback(
    async (
      species: string,
      gender: string,
      style: string,
      language: string,
      count: number
    ): Promise<{ names: string[]; explanations: string[] }> => {
      try {
        console.log("Generating pet names with params:", {
          species,
          gender,
          style,
          language,
          count,
        });
        // Call our API route to generate names using Gemini
        const params = JSON.stringify({
          species,
          gender,
          style,
          language,
          count,
        });
        const res = await interpret(`GENERATE_PET_NAMES:${params}`);
        console.log("API Response for pet names:", res);
        if (res.intent === "PET_NAMES_GENERATED" && res.slots?.generatedNames) {
          console.log(
            "Successfully generated names:",
            res.slots.generatedNames
          );
          return {
            names: res.slots.generatedNames,
            explanations: res.slots.explanations || [],
          };
        }
        // Unexpected response – use local fallback
        console.warn("Unexpected AI response, using fallback. Response:", res);
        throw new Error("Unexpected AI response");
      } catch (error) {
        console.error("Error generating pet names:", error);
        // Local fallback generation
        const fallback = generatePetNamesLocally(
          species || "แมว",
          gender || "เมีย",
          count
        );
        console.log("Using fallback names:", fallback);
        return fallback;
      }
    },
    [interpret]
  );

  const startAudioAnalysis = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
        },
      });
      streamRef.current = stream;
      const audioContext = new (window.AudioContext ||
        (window as any).webkitAudioContext)();
      await audioContext.resume();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.9;
      const microphone = audioContext.createMediaStreamSource(stream);
      microphone.connect(analyser);
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      microphoneRef.current = microphone;
      if (!analyserRef.current) return;
      const bufferLength = analyser.fftSize;
      const dataArray = new Uint8Array(bufferLength);
      const monitor = () => {
        if (!listeningRef.current || !analyserRef.current) {
          if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
          }
          return;
        }
        analyser.getByteTimeDomainData(dataArray);
        let sum = 0;
        for (let i = 0; i < bufferLength; i += 4) {
          const v = (dataArray[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.min(1, Math.sqrt(sum / (bufferLength / 4)));
        audioLevelRef.current = rms * 255;
        levelRef.current = levelRef.current + (rms - levelRef.current) * 0.2;
        rafRef.current = requestAnimationFrame(monitor);
      };
      rafRef.current = requestAnimationFrame(monitor);
    } catch (error) {
      console.error("Error accessing microphone:", error);
    }
  }, []);
  const stopAudioAnalysis = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    microphoneRef.current = null;
  }, []);

  // Request microphone permission once and record the result
  const requestMicrophonePermission = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setPermissionGranted(true);
      setCurrentStep("ready");
      return true;
    } catch (error) {
      setCurrentStep("error");
      return false;
    }
  }, []);

  const startListening = useCallback(async () => {
    if (
      !recognition ||
      !systemReady ||
      !permissionGranted ||
      listeningRef.current
    )
      return;
    if (!isOnline) {
      const msg = "ออฟไลน์อยู่ครับ เชื่อมต่ออินเทอร์เน็ตก่อนแล้วลองใหม่";
      setAiResponse(msg);
      speakText(msg);
      return;
    }
    try {
      // กัน start ซ้อน
      listeningRef.current = true;
      setIsListening(true);
      setTranscript("");
      netFailCountRef.current = 0; // reset เคาน์เตอร์ error ก่อนเริ่ม

      await startAudioAnalysis();
      await new Promise((r) => setTimeout(r, 120));
      recognition.start();
    } catch (err) {
      console.error("Cannot start listening", err);
      listeningRef.current = false;
      setIsListening(false);
      stopAudioAnalysis();
    }
  }, [
    recognition,
    systemReady,
    permissionGranted,
    startAudioAnalysis,
    isOnline,
    speakText,
  ]);

  const stopListening = useCallback(() => {
    if (recognition && listeningRef.current) {
      try {
        listeningRef.current = false;
        recognition.stop();
        setIsListening(false);
        stopAudioAnalysis();
      } catch (error) {
        console.error("Error stopping recognition:", error);
      }
    }
  }, [recognition, stopAudioAnalysis]);

  const cleanTranscript = useCallback((text: string) => {
    return text
      .replace(/\s+/g, " ")
      .replace(/เเ/g, "แ")
      .replace(/ตั้ง\s*ชื่อ/g, "ตั้งชื่อ")
      .replace(/แม่\s*ว/g, "แมว")
      .replace(/สุ\s*นัก/g, "สุนัข")
      .replace(/หม่า/g, "หมา")
      .replace(/เมี\s*ย/g, "เมีย")
      .trim();
  }, []);
  const fixThaiSpacing = (s: string) =>
    String(s || "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/([\u0E00-\u0E7F])\s+([\u0E00-\u0E7F])/g, "$1$2")
      .replace(/\s{2,}/g, " ")
      .trim();

  const confirmAction = useCallback(
    (message: string, action: () => void) => {
      setPendingAction({ message, action });
      setShowConfirmDialog(true);
      updateContext("confirmation", message, "helpful");
      setAiResponse(message);
      speakText(message);
    },
    [updateContext, setAiResponse, speakText]
  );

  const voiceCommands: VoiceCommand[] = useMemo(
    () => [
      {
        keywords: ["หน้าแรก", "โฮม", "home", "หน้าหลัก", "กลับ", "บ้าน"],
        action: () => {
          safePush("/");
          setAiResponse("กำลังไปหน้าแรกครับ");
          speakText("กำลังไปหน้าแรกครับ");
        },
        description: "ไปหน้าแรก",
      },
      {
        keywords: ["อาหารหมา", "อาหารสุนัข", "ดูอาหารหมา", "ซื้ออาหารหมา"],
        action: () => {
          safePush("/categories/dogs");
          setAiResponse("กำลังค้นหาอาหารสำหรับสุนัขครับ");
          speakText("กำลังค้นหาอาหารสำหรับสุนัขครับ");
        },
        description: "ค้นหาอาหารสำหรับสุนัข",
      },
      {
        keywords: ["อาหารแมว", "ดูอาหารแมว", "ซื้ออาหารแมว"],
        action: () => {
          safePush("/categories/cats");
          setAiResponse("กำลังค้นหาอาหารสำหรับแมวครับ");
          speakText("กำลังค้นหาอาหารสำหรับแมวครับ");
        },
        description: "ค้นหาอาหารสำหรับแมว",
      },
      {
        keywords: ["อาหารปลา", "ดูอาหารปลา", "ซื้ออาหารปลา"],
        action: () => {
          safePush("/categories/fish");
          setAiResponse("กำลังค้นหาอาหารสำหรับปลาครับ");
          speakText("กำลังค้นหาอาหารสำหรับปลาครับ");
        },
        description: "ค้นหาอาหารสำหรับปลา",
      },
      {
        keywords: ["อาหารนก", "ดูอาหารนก", "ซื้ออาหารนก"],
        action: () => {
          safePush("/categories/birds");
          setAiResponse("กำลังค้นหาอาหารสำหรับนกครับ");
          speakText("กำลังค้นหาอาหารสำหรับนกครับ");
        },
        description: "ค้นหาอาหารสำหรับนก",
      },
      {
        keywords: ["อาหารแฮมเตอร์", "ดูอาหารแฮมเตอร์", "ซื้ออาหารแฮมเตอร์"],
        action: () => {
          safePush("/categories/hamsters");
          setAiResponse("กำลังค้นหาอาหารสำหรับแฮมเตอร์ครับ");
          speakText("กำลังค้นหาอาหารสำหรับแฮมเตอร์ครับ");
        },
        description: "ค้นหาอาหารสำหรับแฮมเตอร์",
      },
      {
        keywords: ["ตะกร้า", "cart", "ตะกร้าสินค้า", "ชอปปิ้ง"],
        action: () => {
          safePush("/cart");
          setAiResponse("กำลังเปิดตะกร้าสินค้าครับ");
          speakText("กำลังเปิดตะกร้าสินค้าครับ");
        },
        description: "เปิดตะกร้าสินค้า",
      },
      {
        keywords: ["เข้าสู่ระบบ", "login", "ล็อกอิน", "สมัครสมาชิก"],
        action: () => {
          safePush("/auth/login");
          setAiResponse("กำลังไปหน้าเข้าสู่ระบบครับ");
          speakText("กำลังไปหน้าเข้าสู่ระบบครับ");
        },
        description: "เข้าสู่ระบบ",
      },
      {
        keywords: [],
        action: () => {
          setPetNamingState({
            isActive: true,
            step: "species",
            species: "",
            gender: "",
            personality: "",
            style: "",
            meaning: "",
            language: "",
            suggestedNames: [],
            currentNameIndex: 0,
            nameExplanations: [],
            rejectedNames: [],
            preferences: [],
          });
          updateContext("pet_naming", "เริ่มตั้งชื่อ", "excited");
          const message =
            "ผมจะช่วยคุณตั้งชื่อสัตว์เลี้ยงครับ สัตว์เลี้ยงของคุณเป็นอะไรครับ";
          setAiResponse(message);
          speakText(message);
        },
        description: "ช่วยตั้งชื่อสัตว์เลี้ยง",
      },
      {
        keywords: ["ยกเลิก", "ออก", "หยุด", "ไม่เอา", "cancel", "เลิก"],
        action: () => {
          if (petNamingState.isActive) {
            setPetNamingState({
              isActive: false,
              step: "species",
              species: "",
              gender: "",
              personality: "",
              style: "",
              meaning: "",
              language: "",
              suggestedNames: [],
              currentNameIndex: 0,
              nameExplanations: [],
              rejectedNames: [],
              preferences: [],
            });
            const message = "ยกเลิกการตั้งชื่อแล้วครับ มีคำสั่งอื่นอีกมั้ยครับ";
            setAiResponse(message);
            updateContext("general", "ยกเลิก", "friendly");
            speakText(message);
          }
        },
        description: "ยกเลิกการดำเนินการ",
      },
      {
        keywords: ["ช่วย", "help", "คำสั่ง", "ทำอะไรได้บ้าง", "ช่วยเหลือ"],
        action: () => {
          const helpMessage =
            "ผมช่วยค้นหาอาหารสัตว์เลี้ยง ตั้งชื่อสัตว์เลี้ยง หรือพาไปหน้าต่างๆ ได้ครับ แถมยังคุยเรื่องทั่วไปได้ด้วยนะ";
          setAiResponse(helpMessage);
          updateContext("help", "ช่วย", "helpful");
          speakText(helpMessage);
        },
        description: "ดูคำสั่งที่ใช้ได้",
      },
    ],
    [
      confirmAction,
      petNamingState.isActive,
      setPetNamingState,
      setAiResponse,
      updateContext,
      speakText,
      safePush,
    ]
  );

  useEffect(() => {
    const apiKey =
      process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || "";
    if (!apiKey || !model) return;
    const callGemini = async (prompt: string): Promise<string[] | null> => {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const body = {
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        };
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        const candidates = data?.candidates || [];
        const text: string | undefined =
          candidates[0]?.content?.parts?.[0]?.text;
        if (!text) return null;
        // Expect the model to return a JSON array of strings; try to parse it
        let json: any;
        try {
          json = JSON.parse(text.trim());
          if (Array.isArray(json)) {
            return json
              .filter((item) => typeof item === "string")
              .map((s) => s.trim());
          }
        } catch (err) {
          // If not JSON, fall back to splitting by commas or new lines
          const list = text
            .split(/[,\n]/)
            .map((s) => s.trim())
            .filter(Boolean);
          return list;
        }
        return null;
      } catch (err) {
        console.warn("Gemini keyword expansion failed:", err);
        return null;
      }
    };
    // Self‑invoking async function to perform the expansion
    (async () => {
      for (const cmd of voiceCommands) {
        try {
          const mainPhrase = cmd.keywords[0];
          // Compose a Thai prompt instructing the model to generate synonyms
          const prompt = `จงให้คีย์เวิร์ดหรือวลีที่คนไทยอาจพูดเพื่อสั่งให้ ${cmd.description}. ให้อยู่ในรูปแบบ JSON array ของสตริง ตัวอย่าง [\"คำ1\", \"คำ2\", ...] อย่าอธิบายเพิ่มเติม`; // instruct not to add commentary
          const result = await callGemini(prompt);
          if (result && result.length) {
            result.forEach((word) => {
              if (!cmd.keywords.includes(word)) {
                cmd.keywords.push(word);
              }
            });
          }
        } catch (err) {
          // Ignore errors for individual commands
        }
      }
    })();
    // Only run once
  }, []);

  // Fetch user's pets from Supabase
  const fetchUserPets = useCallback(async (userId: string) => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from("pets")
        .select("id, name, species, breed")
        .eq("owner_id", userId);
      if (error) {
        console.log("Error fetching pets:", error);
      } else {
        setUserPets(data ?? []);
      }
      setDataLoaded(true);
    } catch (error) {
      console.log("Error fetching pets:", error);
      setDataLoaded(true);
    }
  }, []);

  // Fetch home dashboard data
  const fetchHomeFeed = useCallback(async (uid: string) => {
    if (!uid) return;
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, ai_credits")
        .eq("id", uid)
        .maybeSingle();
      const { data: pets } = await supabase
        .from("pets")
        .select(
          "name, species, breed, birthdate, weight_kg, preferred_food_brand"
        )
        .eq("owner_id", uid);
      const { data: recentOrders } = await supabase
        .from("orders")
        .select(
          `
        id, total_amount, created_at, status,
        order_items!inner(product_id, quantity, product_name, price)
      `
        )
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(3);
      const { data: wishlistRows } = await supabase
        .from("wishlists")
        .select(
          `
    products:products (id, name, price, image_url, brand_id, category_id, subcategory, description)
  `
        )
        .eq("user_id", uid)
        .limit(8);
      const { data: cartItems } = await supabase
        .from("cart")
        .select("quantity")
        .eq("user_id", uid);
      // Determine recommended products
      const petSpecies = pets?.map((p) => p.species).filter(Boolean) || [];
      let recommendedProducts: DBProduct[] = [];
      if (petSpecies.length > 0) {
        const primarySpecies = petSpecies[0];
        const { data: speciesProducts } = await supabase
          .from("products")
          .select(
            "id, name, price, image_url, description, brand_id, category_id, subcategory"
          )
          .or(
            `name.ilike.%${primarySpecies}%,description.ilike.%${primarySpecies}%`
          )
          .limit(4);
        // If species is dog or cat, further refine recommendations
        if (primarySpecies === "สุนัข" || primarySpecies === "แมว") {
          const pet = pets.find((p) => p.species === primarySpecies);
          const age = pet?.birthdate
            ? Math.floor(
                (new Date().getTime() - new Date(pet.birthdate).getTime()) /
                  (1000 * 60 * 60 * 24 * 365)
              )
            : null;
          let sizeCategory = "";
          if (pet?.weight_kg) {
            if (primarySpecies === "สุนัข") {
              sizeCategory =
                pet.weight_kg < 10
                  ? "เล็ก"
                  : pet.weight_kg < 25
                  ? "กลาง"
                  : "ใหญ่";
            } else {
              sizeCategory = pet.weight_kg < 4 ? "เล็ก" : "ใหญ่";
            }
          }
          let ageCategory = "";
          if (age !== null) {
            ageCategory = age < 1 ? "ลูก" : age > 7 ? "สูงอายุ" : "โต";
          }
          if (sizeCategory || ageCategory) {
            const { data: smartProducts } = await supabase
              .from("products")
              .select(
                "id, name, price, image_url, description, brand_id, category_id, subcategory"
              )
              .or(
                `name.ilike.%${sizeCategory}%,name.ilike.%${ageCategory}%,description.ilike.%${sizeCategory}%,description.ilike.%${ageCategory}%`
              )
              .neq(
                "id",
                (speciesProducts || []).map((p) => p.id)
              )
              .limit(4);
            recommendedProducts = [
              ...(speciesProducts || []),
              ...(smartProducts || []),
            ];
          } else {
            recommendedProducts = speciesProducts || [];
          }
        } else {
          recommendedProducts = speciesProducts || [];
        }
      }
      if (recommendedProducts.length === 0) {
        const { data: popularProducts } = await supabase
          .from("products")
          .select(
            "id, name, price, image_url, description, brand_id, category_id, subcategory"
          )
          .order("created_at", { ascending: false })
          .limit(8);
        recommendedProducts = popularProducts || [];
      }
      // Products that the user has purchased before
      let buyAgainProducts: DBProduct[] = [];
      if (recentOrders && recentOrders.length > 0) {
        const productIds = recentOrders
          .flatMap((order) => order.order_items.map((item) => item.product_id))
          .filter((id, index, arr) => arr.indexOf(id) === index)
          .slice(0, 8);
        if (productIds.length > 0) {
          const { data: buyAgain } = await supabase
            .from("products")
            .select(
              "id, name, price, image_url, description, brand_id, category_id, subcategory"
            )
            .in("id", productIds);
          buyAgainProducts = buyAgain || [];
        }
      }
      // Products from preferred brands
      let brandProducts: DBProduct[] = [];
      const preferredBrands =
        pets?.map((p) => p.preferred_food_brand).filter(Boolean) || [];
      if (preferredBrands.length > 0) {
        const { data: brands } = await supabase
          .from("brands")
          .select("id")
          .in("name", preferredBrands);
        if (brands && brands.length > 0) {
          const { data: brandItems } = await supabase
            .from("products")
            .select(
              "id, name, price, image_url, description, brand_id, category_id, subcategory"
            )
            .in(
              "brand_id",
              brands.map((b) => b.id)
            )
            .limit(8);
          brandProducts = brandItems || [];
        }
      }
      const wishlistProducts: DBProduct[] = (wishlistRows ?? [])
        .flatMap((r: any) => (r?.products ? [r.products] : []))
        .filter(Boolean) as DBProduct[];
      setHomeFeed({
        buyAgain: buyAgainProducts,
        frequent: brandProducts,
        bySpecies: recommendedProducts,
        wishlist: wishlistProducts,
        fullName: profile?.full_name,
        userProfile: profile || undefined,
        pets: (pets ?? []) as any[],
        recentOrders: (recentOrders ?? []).map((o: any) => ({
          ...o,
          status: o.status as OrderStatus,
        })),
        cartItemCount: (cartItems ?? []).reduce(
          (sum: number, item: any) => sum + (item.quantity ?? 0),
          0
        ),
      });
    } catch (e) {
      console.error("fetchHomeFeed error:", e);
    }
  }, []);

  // Generate suggestions based on conversation context
  const generateSmartSuggestions = useMemo(() => {
    const baseCommands = [
      "ตั้งชื่อสัตว์เลี้ยง",
      "ค้นหาอาหารสุนัข",
      "ค้นหาอาหารแมว",
      "ไปหน้าแรก",
    ];
    if (user && userPets.length > 0) {
      const petNames = userPets.map((pet) => pet.name).join(" และ ");
      const petTypes = [...new Set(userPets.map((pet) => pet.species))];
      if (conversationContext.lastTopic === "pet_naming") {
        return `คุณมีสัตว์เลี้ยง ${petNames} อยากตั้งชื่อให้ตัวใหม่อีกมั้ยครับ`;
      }
      return `คุณมีสัตว์เลี้ยง${petTypes.join(
        " และ "
      )} ชื่อ ${petNames} ต้องการค้นหาอาหารประเภทไหนครับ`;
    }
    if (conversationContext.lastTopic === "pet_naming") {
      return "อยากตั้งชื่อสัตว์เลี้ยงตัวใหม่อีกมั้ยครับ";
    }
    return `ลองพูดคำสั่งเหล่านี้ดุครับ: ${baseCommands
      .slice(0, 2)
      .join(" หรือ ")}`;
  }, [user, userPets, conversationContext.lastTopic]);

  // Normalise text for fuzzy command matching
  const normalize = useCallback((s: string) => {
    return s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0E46]/g, "")
      .replace(/\s+/g, "")
      .replace(/[^\u0E00-\u0E7Fa-z0-9]/g, "")
      .replace(/(ครับ|ค่ะ|คะ|ขอหน่อย|หน่อย|ด้วย|นะ|จ้า|จร้า)/g, "")
      .replace(/(อะ|เอ่อ|เออ)/g, "");
  }, []);

  // Match a command string against a list of keywords using fuzzy logic
  const matchCommand = useCallback(
    (text: string, keywords: string[]) => {
      const normalizedText = normalize(text);
      return keywords.some((keyword) => {
        const normalizedKeyword = normalize(keyword);
        if (normalizedText.includes(normalizedKeyword)) return true;
        const fuzzyMatches: Record<string, string[]> = {
          หมา: ["มหา", "หม่า", "หา"],
          แมว: ["เมว", "แม่ว", "เม้ว"],
          ตั้งชื่อ: ["ตังชื่อ", "ตั้งชิ่อ", "ชื่อ"],
          อาหาร: ["อาร", "อาหา", "ฮาหาร"],
          ตะกร้า: ["ตะกร่า", "ตะค้า", "กะรว้า"],
        };
        if (fuzzyMatches[keyword]) {
          return fuzzyMatches[keyword].some((fuzzy) =>
            normalizedText.includes(normalize(fuzzy))
          );
        }
        return false;
      });
    },
    [normalize]
  );

  // Handle confirmation result (yes or no)
  const handleConfirmation = useCallback(
    (confirmed: boolean) => {
      setShowConfirmDialog(false);
      if (confirmed && pendingAction) {
        const confirmMessage = "ดำเนินการต่อครับ";
        setAiResponse(confirmMessage);
        updateContext("action", "confirmed", "helpful");
        speakText(confirmMessage);
        pendingAction.action();
      } else {
        const cancelMessage = "ยกเลิกแล้วครับ มีคำสั่งอื่นอีกมั้ยครับ";
        setAiResponse(cancelMessage);
        updateContext("general", "cancelled", "friendly");
        speakText(cancelMessage);
      }
      setPendingAction(null);
    },
    [pendingAction, updateContext, speakText]
  );

  const processVoiceCommand = useCallback(
    async (command: string) => {
      if (Date.now() < muteUntilRef.current || isSpeaking) {
        return;
      }
      const fixedInput = fixThaiSpacing(command);
      const cleanedCommand = cleanTranscript(fixedInput);
      const sanitize = (s: string) =>
        s
          .replace(/(ครับ|ค่ะ|คะ|ด้วย|หน่อย|ไอ้|กู|มึง|โว้ย|เฮ้ย|นะ)/g, "")
          .trim();
      const lowerCommand = sanitize(cleanedCommand.toLowerCase());
      setConversationContext((prev) => ({
        ...prev,
        sessionHistory: [...prev.sessionHistory.slice(-10), cleanedCommand],
      }));
      if (showConfirmDialog) {
        if (
          lowerCommand.includes("ใช่") ||
          lowerCommand.includes("โอเค") ||
          lowerCommand.includes("ครับ") ||
          lowerCommand.includes("ค่ะ") ||
          lowerCommand.includes("yes") ||
          lowerCommand.includes("ok") ||
          lowerCommand.includes("ดี") ||
          lowerCommand.includes("เอา") ||
          lowerCommand.includes("ไป")
        ) {
          handleConfirmation(true);
          return;
        } else if (
          lowerCommand.includes("ไม่") ||
          lowerCommand.includes("ยกเลิก") ||
          lowerCommand.includes("no") ||
          lowerCommand.includes("cancel") ||
          lowerCommand.includes("หยุด") ||
          lowerCommand.includes("ไม่เอา")
        ) {
          handleConfirmation(false);
          return;
        } else {
          const clarifyMessage =
            "พูดว่า 'ใช่' เพื่อยืนยัน หรือ 'ไม่' เพื่อยกเลิกครับ";
          setAiResponse(clarifyMessage);
          speakText(clarifyMessage);
          return;
        }
      }

      // Check voice commands first before calling AI
      const matched = voiceCommands.find((cmd) =>
        cmd.keywords.some((kw) => lowerCommand.includes(kw.toLowerCase()))
      );
      if (matched) {
        setAiResponse(`คุณพูดว่า "${cleanedCommand}"`);
        updateContext("command", cleanedCommand, "helpful");
        matched.action();
        return;
      }

      const ai = await interpret(lowerCommand, {
        phase: petNamingState.isActive ? "pet_naming" : "general",
        step: petNamingState.step,
        known: {
          species: petNamingState.species,
          gender: petNamingState.gender,
          personality: petNamingState.personality,
          style: petNamingState.style,
          meaning: petNamingState.meaning,
          language: petNamingState.language,
        },
      });
      if (ai.say) {
        setAiResponse(ai.say);
        speakText(ai.say);
      }
      switch (ai.intent) {
        case "CHAT": {
          const reply = ai.say || "ครับผม";
          setAiResponse(reply);
          speakText(reply);
          updateContext("chat", cleanedCommand, "friendly");
          return;
        }
        case "GO_HOME": {
          const go = () => safePush("/");
          return ai.need_confirmation
            ? confirmAction("ไปหน้าแรกใช่หรือไม่ครับ", go)
            : go();
        }
        case "OPEN_CART": {
          const go = () => safePush("/cart");
          return ai.need_confirmation
            ? confirmAction("เปิดตะกร้าสินค้าใช่หรือไม่ครับ", go)
            : go();
        }
        case "GO_TO_CATEGORY": {
          const sp = ai.slots?.species;
          const map: Record<string, string> = {
            หมา: "dogs",
            สุนัข: "dogs",
            แมว: "cats",
            นก: "birds",
            ปลา: "fish",
            แฮมเตอร์: "hamsters",
          };
          const path = sp ? map[sp] : null;
          const query = new URLSearchParams();
          if (ai.slots?.filter) query.set("filter", ai.slots.filter);
          if (ai.slots?.stage) query.set("stage", ai.slots.stage);
          const go = () => {
            const url = path
              ? `/categories/${path}${query.toString() ? `?${query}` : ""}`
              : "/categories";
            safePush(url);
          };
          return ai.need_confirmation
            ? confirmAction("ให้ผมหาอาหารตามที่บอกใช่ไหมครับ", go)
            : go();
        }
        case "SEARCH_PRODUCTS": {
          const q = ai.slots?.query;
          const go = () => {
            const url = q ? `/search?q=${encodeURIComponent(q)}` : "/search";
            safePush(url);
          };
          return ai.need_confirmation
            ? confirmAction(`ต้องการให้ผมค้นหา "${q}" ใช่ไหมครับ`, go)
            : go();
        }
        case "PET_NAME": {
          const slots = ai.slots || {};
          setPetNamingState({
            isActive: true,
            species: slots.species || "",
            gender: slots.gender || "",
            personality: slots.personality || "",
            style: slots.style || "",
            meaning: slots.meaning || "",
            language: slots.language || "",
            suggestedNames: [],
            currentNameIndex: 0,
            nameExplanations: [],
            rejectedNames: [],
            preferences: [],
            step: "generating",
          });
          const generatingMessage =
            "กำลังคิดชื่อที่เหมาะสมให้ครับ รอสักครู่...";
          setAiResponse(generatingMessage);
          speakText(generatingMessage);
          try {
            const requestedCount = clamp(
              slots.count ?? DEFAULT_PRESENT_COUNT,
              1,
              MAX_NAME_COUNT
            );
            const res = await generatePetNamesWithAI(
              slots.species || "แมว",
              slots.gender || "เมีย",
              slots.style || "น่ารัก",
              slots.language || "ไทย",
              requestedCount
            );
            setPetNamingState((prev) => ({
              ...prev,
              suggestedNames: res.names,
              nameExplanations: res.explanations,
              step: "presenting",
              currentNameIndex: 0,
            }));
            const list = res.names
              .map(
                (n, i) =>
                  `${i + 1}. ${n}${
                    res.explanations[i] ? ` (${res.explanations[i]})` : ""
                  }`
              )
              .join("\n");
            const displayMsg = `ผมมีชื่อให้เลือก ${res.names.length} ชื่อครับ:\n\n${list}`;
            const voiceMsg = `ผมมีชื่อให้เลือก ${
              res.names.length
            } ชื่อครับ คือ ${res.names.join(", ")}`;
            setAiResponse(displayMsg);
            updateContext("pet_naming", "presenting", "excited");
            speakText(voiceMsg);
          } catch {
            const errMsg = "มีปัญหานิดหน่อย ขอถามซ้ำอีกครั้งนะครับ";
            setAiResponse(errMsg);
            speakText(errMsg);
          }
          return;
        }
        case "NEXT_NAME": {
          if (
            !petNamingState.isActive ||
            !petNamingState.suggestedNames.length
          ) {
            const msg =
              "ยังไม่ได้เริ่มตั้งชื่อครับ พูดว่า 'ตั้งชื่อ' เพื่อเริ่มได้เลย";
            setAiResponse(msg);
            speakText(msg);
            return;
          }
          setPetNamingState((prev) => {
            const total = prev.suggestedNames.length;
            const nextIdx = (prev.currentNameIndex + 1) % total;
            const msg = `งั้นลองชื่อ "${prev.suggestedNames[nextIdx]}" ${
              prev.nameExplanations[nextIdx]
                ? `ความหมาย${prev.nameExplanations[nextIdx]}`
                : ""
            } ชอบมั้ยครับ หรือพูดว่า "ชื่อใหม่"`;
            setAiResponse(msg);
            speakText(msg);
            return {
              ...prev,
              currentNameIndex: nextIdx,
            };
          });
          return;
        }
        case "MORE_NAMES": {
          if (!petNamingState.isActive) {
            const msg =
              "ยังไม่ได้เริ่มตั้งชื่อครับ พูดว่า 'ตั้งชื่อ' เพื่อเริ่มได้เลย";
            setAiResponse(msg);
            speakText(msg);
            return;
          }
          const generatingMessage = "กำลังคิดชื่อใหม่ให้ครับ รอสักครู่...";
          setAiResponse(generatingMessage);
          speakText(generatingMessage);
          try {
            const want = clamp(
              ai.slots?.count ?? DEFAULT_PRESENT_COUNT,
              1,
              MAX_NAME_COUNT
            );
            const res = await generatePetNamesWithAI(
              petNamingState.species || "แมว",
              petNamingState.gender || "เมีย",
              petNamingState.style || "น่ารัก",
              petNamingState.language || "ไทย",
              want
            );
            setPetNamingState((prev) => ({
              ...prev,
              suggestedNames: [...prev.suggestedNames, ...res.names],
              nameExplanations: [...prev.nameExplanations, ...res.explanations],
            }));
            const list = res.names
              .map(
                (n, i) =>
                  `${i + 1}. ${n}${
                    res.explanations[i] ? ` (${res.explanations[i]})` : ""
                  }`
              )
              .join(" | ");
            const msg = `เพิ่มให้อีก ${res.names.length} ชื่อ: ${list}`;
            setAiResponse(msg);
            speakText(msg);
          } catch {
            const errMsg = "มีปัญหาในการสร้างชื่อใหม่ครับ";
            setAiResponse(errMsg);
            speakText(errMsg);
          }
          return;
        }
        case "ACCEPT_NAME": {
          if (
            !petNamingState.isActive ||
            !petNamingState.suggestedNames.length
          ) {
            const msg = "ยังไม่มีชื่อให้เลือกครับ เริ่มด้วย 'ตั้งชื่อ' ก่อนนะ";
            setAiResponse(msg);
            speakText(msg);
            return;
          }
          const name =
            petNamingState.suggestedNames[petNamingState.currentNameIndex];
          const msg = `ตกลงครับ ใช้ชื่อ "${name}" ให้สัตว์เลี้ยงของคุณ`;
          setAiResponse(msg);
          speakText(msg);
          setPetNamingState((prev) => ({
            ...prev,
            isActive: false,
            step: "species",
          }));
          updateContext("pet_naming", `accept:${name}`, "friendly");
          return;
        }
        case "EXIT_PET_NAME": {
          if (petNamingState.isActive) {
            setPetNamingState({
              isActive: false,
              step: "species",
              species: "",
              gender: "",
              personality: "",
              style: "",
              meaning: "",
              language: "",
              suggestedNames: [],
              currentNameIndex: 0,
              nameExplanations: [],
              rejectedNames: [],
              preferences: [],
            });
            const message = "ยกเลิกการตั้งชื่อแล้วครับ";
            setAiResponse(message);
            speakText(message);
          }
          return;
        }
        case "HELP": {
          return;
        }
        case "ERROR": {
          const errorMsg = ai.say || "เกิดข้อผิดพลาดครับ ลองใหม่อีกครั้งนะครับ";
          setAiResponse(errorMsg);
          speakText(errorMsg);
          return;
        }
        default: {
          console.log("AI Response:", ai);
          const matched = voiceCommands.find((cmd) =>
            matchCommand(cleanedCommand, cmd.keywords)
          );
          if (matched) {
            setAiResponse(`คุณพูดว่า "${cleanedCommand}"`);
            updateContext("command", cleanedCommand, "helpful");
            matched.action();
            return;
          }
          const fallbackMessage =
            ai.say ||
            `ไม่เข้าใจครับ "${cleanedCommand}" ลองพูดอย่างอื่นดูมั้ย?`;
          setAiResponse(fallbackMessage);
          updateContext("unknown", cleanedCommand, "helpful");
          speakText(fallbackMessage);
        }
      }
    },
    [
      petNamingState,
      showConfirmDialog,
      interpret,
      handleConfirmation,
      voiceCommands,
      matchCommand,
      updateContext,
      speakText,
      generatePetNamesWithAI,
      isSpeaking,
      confirmAction,
      setPetNamingState,
      cleanTranscript,
    ]
  );

  // Start welcome message once the system is ready
  const startWelcomeFlow = useCallback(() => {
    if (aiResponse) return;
    const welcomeMessage = "ยินดีต้อนรับ อยากให้ช่วยเรื่องอะไรดีครับ?";
    setAiResponse(welcomeMessage);
    updateContext("welcome", "เริ่มต้น", "friendly");
    speakText(welcomeMessage);
  }, [aiResponse, setAiResponse, updateContext, speakText]);

  const initializeSystem = useCallback(async () => {
    if (typeof window === "undefined") return;
    if (initializedRef.current) return;
    const hasWebkitSpeech = "webkitSpeechRecognition" in window;
    const hasSpeech = "SpeechRecognition" in window;
    const hasTTS = "speechSynthesis" in window;
    if (!hasWebkitSpeech && !hasSpeech) {
      setCurrentStep("error");
      setAiResponse("กรุณาใช้ Google Chrome เพื่อใช้งานคำสั่งเสียง");
      return;
    }
    if (!hasTTS) {
      setCurrentStep("error");
      setAiResponse("เบราว์เซอร์ไม่รองรับการพูด");
      return;
    }
    const SpeechRecognition =
      (window as any).webkitSpeechRecognition ||
      (window as any).SpeechRecognition;
    const recognitionInstance = new SpeechRecognition();
    recognitionInstance.continuous = true;
    recognitionInstance.interimResults = true;
    recognitionInstance.lang = "th-TH";
    recognitionInstance.maxAlternatives = 3;

    recognitionInstance.onresult = (event: any) => {
      let finalTranscript = "";
      let interimTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = result[0]?.transcript || "";
        if (result.isFinal) {
          finalTranscript += piece;
        } else {
          interimTranscript += piece;
        }
      }

      const combined = fixThaiSpacing(
        (finalTranscript + " " + interimTranscript).trim()
      );
      setTranscript(combined);
      if (inputRef.current) {
        inputRef.current.value = combined; // <<<<<< เติมในช่องพิมพ์แบบเรียลไทม์
      }

      if (finalTranscript.trim()) {
        const fixed = fixThaiSpacing(finalTranscript);
        setTranscript(fixed);
        if (inputRef.current) inputRef.current.value = fixed;

        setTimeout(() => {
          if (listeningRef.current && recognitionInstance) {
            listeningRef.current = false;
            recognitionInstance.stop();
            setIsListening(false);
            stopAudioAnalysis();
          }
          processVoiceCommand(fixed);
        }, 100);
      }
    };

    recognitionInstance.onstart = () => {
      listeningRef.current = true;
      setIsListening(true);
    };
    recognitionInstance.onend = () => {
      listeningRef.current = false;
      setIsListening(false);
      stopAudioAnalysis();
    };

    recognitionInstance.onerror = (event: any) => {
      const err = String(event?.error || "");
      console.error("Speech recognition error:", err);

      // ปิด session ปัจจุบันให้เรียบร้อย
      listeningRef.current = false;
      setIsListening(false);
      stopAudioAnalysis();

      // แยกสาเหตุที่พบบ่อย
      if (err === "not-allowed" || err === "service-not-allowed") {
        setCurrentStep("permission");
        setAiResponse("เบราว์เซอร์ไม่อนุญาตใช้ไมโครโฟน กรุณาอนุญาตแล้วลองใหม่");
        return;
      }
      if (err === "no-speech") {
        setAiResponse("ไม่ได้ยินเสียงครับ ลองพูดใกล้ไมค์หรือเพิ่มเสียงอีกนิด");
        return;
      }
      if (err === "audio-capture") {
        setAiResponse("ไม่พบไมโครโฟน หรืออุปกรณ์เสียงไม่พร้อม");
        return;
      }

      // เคสนี้แหละที่คุณเจอ
      if (err === "network") {
        // อธิบายสาเหตุให้ผู้ใช้
        setAiResponse(
          !isOnline
            ? "ออฟไลน์อยู่ครับ เชื่อมต่อเน็ตก่อนแล้วลองใหม่"
            : "เครือข่ายมีปัญหาในการส่งเสียงไปประมวลผล ลองใหม่อีกครั้งได้ครับ"
        );

        // ถ้าออนไลน์อยู่ ลอง auto-retry แบบ backoff (สูงสุด 3 ครั้ง)
        if (isOnline && netFailCountRef.current < 3) {
          const attempt = ++netFailCountRef.current;
          const delay = Math.min(1500 * attempt, 4000); // 1.5s, 3s, 4s
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = window.setTimeout(async () => {
            // ป้องกัน start ซ้อน
            if (!recognition || listeningRef.current) return;
            try {
              listeningRef.current = true;
              setIsListening(true);
              await startAudioAnalysis();
              await new Promise((r) => setTimeout(r, 120));
              recognition.start();
            } catch (e) {
              console.error("Retry start failed:", e);
              listeningRef.current = false;
              setIsListening(false);
              stopAudioAnalysis();
            }
          }, delay) as unknown as number;
        }
        return;
      }

      // อื่น ๆ
      setAiResponse(
        "เกิดข้อผิดพลาดกับระบบฟังคำสั่งเสียง ลองใหม่อีกครั้งได้ครับ"
      );
    };

    setRecognition(recognitionInstance);
    initializedRef.current = true;
    setCurrentStep("permission");
    setAiResponse("กำลังขออนุญาตใช้ไมโครโฟน...");
    const granted = await requestMicrophonePermission();
    if (granted) {
      setSystemReady(true);
      if (!welcomedRef.current) {
        welcomedRef.current = true;
        setTimeout(() => {
          startWelcomeFlow();
        }, 500);
      }
    }
  }, [
    processVoiceCommand,
    requestMicrophonePermission,
    startWelcomeFlow,
    stopAudioAnalysis,
  ]);

  // Initialise the system once at mount time
  useEffect(() => {
    if (loading) return;
    if (typeof window === "undefined") return;
    if (initializedRef.current) return;
    const timer = setTimeout(() => {
      initializeSystem();
    }, 100);
    return () => clearTimeout(timer);
  }, [loading, initializeSystem]);

  // Fetch user data once logged in
  useEffect(() => {
    if (!loading && user?.id) {
      fetchUserPets(user.id);
      fetchHomeFeed(user.id);
    }
  }, [loading, user?.id, fetchUserPets, fetchHomeFeed]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      listeningRef.current = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      stopAudioAnalysis();
      stopSpeaking();
    };
  }, []);

  const renderContent = () => {
    switch (currentStep) {
      case "loading":
        return (
          <div className="text-white text-2xl text-center">
            กำลังโหลดระบบเสียง...
          </div>
        );
      case "permission":
        return (
          <div className="text-white text-center">
            <div className="text-2xl mb-4">กำลังขออนุญาตใช้ไมโครโฟน</div>
            <div className="text-lg opacity-80">
              กรุณาคลิก "อนุญาต" เมื่อเบราว์เซอร์ถาม
            </div>
            <button
              onClick={requestMicrophonePermission}
              className="mt-6 px-6 py-3 bg-white/20 backdrop-blur-sm text-white rounded-full hover:bg-white/30 transition-all duration-300"
            >
              ลองอีกครั้ง
            </button>
          </div>
        );
      case "error":
        return (
          <div className="text-white text-center">
            <div className="text-2xl mb-4">ไม่สามารถใช้งานได้</div>
            <div className="text-lg opacity-80 mb-6">
              กรุณาใช้ Google Chrome และอนุญาตไมโครโฟน
            </div>
            <button
              onClick={initializeSystem}
              className="px-6 py-3 bg-white/20 backdrop-blur-sm text-white rounded-full hover:bg-white/30 transition-all duration-300"
            >
              ลองใหม่
            </button>
          </div>
        );
      case "ready":
        return (
          <>
            <div className="w-full max-w-5xl mx-auto">
              {/* Header with user greeting */}
              {homeFeed.userProfile?.full_name && (
                <div className="mb-6 text-center">
                  <h1 className="text-2xl sm:text-3xl text-white font-light">
                    สวัสดี
                    {homeFeed.userProfile.full_name
                      ? ` คุณ${homeFeed.userProfile.full_name}`
                      : ""}{" "}
                    👋
                  </h1>
                  <p className="text-white/70 mt-1">
                    {homeFeed.pets.length > 0
                      ? `คุณมีสัตว์เลี้ยง ${homeFeed.pets.length} ตัว`
                      : "เพิ่มข้อมูลสัตว์เลี้ยงเพื่อรับคำแนะนำที่ดีกว่า"}
                    {homeFeed.cartItemCount &&
                      homeFeed.cartItemCount > 0 &&
                      ` • มีสินค้าในตะกร้า ${homeFeed.cartItemCount} ชิ้น`}
                  </p>
                </div>
              )}
              {/* Voice Assistant Card */}
              <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 shadow-2xl p-6 sm:p-8 text-white mb-8">
                <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold leading-tight text-center mb-6">
                  {aiResponse ||
                    "ลองถามอะไรดู เช่น 'อาหารไหนดีสำหรับสุนัขพันธุ์เล็ก' หรือ 'ตั้งชื่อแมวตัวผู้'"}
                </h2>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    onClick={isListening ? stopListening : startListening}
                    className={`inline-flex items-center justify-center rounded-2xl px-6 py-3 border text-base sm:text-lg font-medium transition-all duration-200 bg-white/10 hover:bg-white/15 active:bg-white/20 border-white/25 text-white btn-mic${
                      isListening ? " btn-mic--listening" : ""
                    }`}
                    aria-pressed={isListening}
                    aria-live="polite"
                  >
                    {isListening ? "กำลังฟัง… คลิกเพื่อหยุด" : "พูดกับบอท"}
                  </button>
                  <div className="flex-1 min-w-[260px]">
                    <label htmlFor="assistant-input" className="sr-only">
                      พิมพ์คำถาม
                    </label>
                    <div
                      className="flex items-center gap-2 rounded-2xl bg-white/90 text-gray-900 px-3 py-2 border border-white transition-all duration-200"
                      style={{ boxShadow: "0 8px 26px rgba(0,0,0,.12)" }}
                    >
                      <input
                        id="assistant-input"
                        ref={inputRef}
                        placeholder="พิมพ์เช่น: อาหารสุนัขยี่ห้อไหนดี / ตั้งชื่อแมวตัวผู้"
                        className="w-full bg-transparent outline-none placeholder-gray-500 text-sm sm:text-base"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const v = (
                              e.target as HTMLInputElement
                            ).value.trim();
                            if (v) {
                              (e.target as HTMLInputElement).value = "";
                              processVoiceCommand(v);
                            }
                          }
                        }}
                      />

                      <kbd className="hidden sm:inline-block text-xs text-gray-600 bg-gray-200/70 rounded px-1.5 py-0.5">
                        Enter
                      </kbd>
                    </div>
                  </div>
                </div>
              </div>
              {/* Quick Action Categories */}
              <div className="mb-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {CATEGORIES.map(({ label, slug }) => (
                  <button
                    key={slug}
                    onClick={() => safePush(`/categories/${slug}`)}
                    className="fx-pill rounded-2xl bg-white/8 hover:bg-white/12 active:bg-white/16 border border-white/15 text-white/90 py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-white/25"
                    aria-label={`ไปที่หมวด ${label}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {/* Personal Dashboard Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                {homeFeed.pets.length > 0 && (
                  <div className="lg:col-span-2">
                    <Section
                      title={`สัตว์เลี้ยงของคุณ (${homeFeed.pets.length} ตัว)`}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {homeFeed.pets.slice(0, 4).map((pet, i) => (
                          <PetCard key={i} pet={pet} />
                        ))}
                      </div>
                      {homeFeed.pets.length > 4 && (
                        <button
                          onClick={() => safePush("/pets")}
                          className="mt-3 text-white/70 text-sm hover:text-white transition"
                        >
                          ดูทั้งหมด {homeFeed.pets.length} ตัว →
                        </button>
                      )}
                    </Section>
                  </div>
                )}
                {homeFeed.recentOrders && homeFeed.recentOrders.length > 0 && (
                  <div>
                    <Section title="คำสั่งซื้อล่าสุด">
                      <div className="space-y-3">
                        {homeFeed.recentOrders.slice(0, 3).map((order) => (
                          <OrderCard key={order.id} order={order} />
                        ))}
                      </div>
                      <button
                        onClick={() => safePush("/orders")}
                        className="mt-3 text-white/70 text-sm hover:text-white transition"
                      >
                        ดูคำสั่งซื้อทั้งหมด →
                      </button>
                    </Section>
                  </div>
                )}
              </div>
              {/* Product Recommendations */}
              <div className="space-y-10">
                {homeFeed.bySpecies.length > 0 && (
                  <Section
                    title={
                      homeFeed.pets.length > 0
                        ? `แนะนำสำหรับ${homeFeed.pets
                            .map((p) => p.species)
                            .join("และ")}`
                        : "สินค้าแนะนำ"
                    }
                  >
                    <ProductGrid
                      items={homeFeed.bySpecies}
                      onOpen={(id) => safePush(`/products/${id}`)}
                    />
                  </Section>
                )}
                {homeFeed.wishlist.length > 0 && (
                  <Section
                    title={`รายการโปรดของคุณ (${homeFeed.wishlist.length} รายการ)`}
                  >
                    <ProductGrid
                      items={homeFeed.wishlist}
                      onOpen={(id) => safePush(`/products/${id}`)}
                    />
                    <button
                      onClick={() => safePush("/wishlist")}
                      className="mt-4 text-white/70 text-sm hover:text-white transition"
                    >
                      ดูรายการโปรดทั้งหมด →
                    </button>
                  </Section>
                )}
                {homeFeed.buyAgain.length > 0 && (
                  <Section title="ซื้ออีกครั้ง">
                    <ProductGrid
                      items={homeFeed.buyAgain}
                      onOpen={(id) => safePush(`/products/${id}`)}
                    />
                  </Section>
                )}
                {homeFeed.frequent.length > 0 && (
                  <Section title="คุณซื้อบ่อย">
                    <ProductGrid
                      items={homeFeed.frequent}
                      onOpen={(id) => safePush(`/products/${id}`)}
                    />
                  </Section>
                )}
              </div>
              {/* Footer */}
              <footer className="mt-16 pt-8 border-t border-white/10">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
                  <div>
                    <h3 className="text-white font-medium mb-3">บัญชีของฉัน</h3>
                    <ul className="space-y-2 text-white/70 text-sm">
                      <li>
                        <button
                          onClick={() => safePush("/profile")}
                          className="hover:text-white transition"
                        >
                          โปรไฟล์
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/pets")}
                          className="hover:text-white transition"
                        >
                          สัตว์เลี้ยงของฉัน
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/orders")}
                          className="hover:text-white transition"
                        >
                          คำสั่งซื้อ
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/addresses")}
                          className="hover:text-white transition"
                        >
                          ที่อยู่จัดส่ง
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-white font-medium mb-3">หมวดหมู่</h3>
                    <ul className="space-y-2 text-white/70 text-sm">
                      {CATEGORIES.map(({ label, slug }) => (
                        <li key={slug}>
                          <button
                            onClick={() => safePush(`/categories/${slug}`)}
                            className="hover:text-white transition"
                          >
                            {label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-white font-medium mb-3">ช่วยเหลือ</h3>
                    <ul className="space-y-2 text-white/70 text-sm">
                      <li>
                        <button
                          onClick={() => safePush("/help")}
                          className="hover:text-white transition"
                        >
                          คำถามที่พบบ่อย
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/contact")}
                          className="hover:text-white transition"
                        >
                          ติดต่อเรา
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/shipping")}
                          className="hover:text-white transition"
                        >
                          การจัดส่ง
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/returns")}
                          className="hover:text-white transition"
                        >
                          การคืนสินค้า
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-white font-medium mb-3">
                      เกี่ยวกับเรา
                    </h3>
                    <ul className="space-y-2 text-white/70 text-sm">
                      <li>
                        <button
                          onClick={() => safePush("/about")}
                          className="hover:text-white transition"
                        >
                          เรื่องราวของเรา
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/careers")}
                          className="hover:text-white transition"
                        >
                          ร่วมงานกับเรา
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/privacy")}
                          className="hover:text-white transition"
                        >
                          นโยบายความเป็นส่วนตัว
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => safePush("/terms")}
                          className="hover:text-white transition"
                        >
                          เงื่อนไขการใช้งาน
                        </button>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="text-center text-white/50 text-sm">
                  <p>
                    © 2025 Pet Shop AI. สร้างด้วยความรักสำหรับสัตว์เลี้ยงทุกตัว
                  </p>
                  {homeFeed.userProfile?.ai_credits && (
                    <p className="mt-1">
                      AI Credits คงเหลือ: {homeFeed.userProfile.ai_credits}{" "}
                      ครั้ง
                    </p>
                  )}
                </div>
              </footer>
            </div>
          </>
        );
      default:
        return null;
    }
  };

  // Main component return
  return (
    <>
      <div className="relative min-h-screen">
        <div aria-hidden className="fixed inset-0 -z-20 overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-screen h-[56.25vw] min-h-screen min-w-[177.78vh]">
            <iframe
              className="w-full h-full pointer-events-none"
              src="https://www.youtube.com/embed/OV2njpd2qNA?autoplay=1&mute=1&controls=0&rel=0&loop=1&playlist=OV2njpd2qNA&playsinline=1&modestbranding=1"
              title="Background video"
              frameBorder="0"
              loading="lazy"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </div>
        <div
          aria-hidden
          className="fixed inset-0 -z-10 bg-black/25 backdrop-blur-sm pointer-events-none"
        />
        <div className="relative z-10 p-8 pt-24 sm:pt-28">
          {renderContent()}
        </div>
      </div>
      <style>{`
      /* ===== Premium hover 'bloom' ===== */
      .fx-pill {
        transition: transform 0.18s ease, box-shadow 0.18s ease,
          background-color 0.18s ease, border-color 0.18s ease;
        will-change: transform, box-shadow;
      }
      .fx-pill:hover {
        transform: translateY(-1px) scale(1.02);
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.22), inset 0 0 0 1px rgba(255, 255, 255, 0.06);
      }
      .fx-pill:active {
        transform: translateY(0) scale(0.995);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.2), inset 0 0 0 1px rgba(255, 255, 255, 0.08);
      }
      /* ===== Mic button: fluid blue ===== */
      @keyframes waveShift {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      .btn-mic {
        position: relative;
        overflow: hidden;
        isolation: isolate;
        transition: transform 0.18s ease, box-shadow 0.18s ease,
          border-color 0.18s ease, background-color 0.18s ease;
      }
      .btn-mic--listening::before {
        content: "";
        position: absolute;
        inset: -1px;
        background: linear-gradient(120deg,#1d4ed8 0%,#60a5fa 40%,#22d3ee 60%,#1d4ed8 100%);
        background-size: 200% 200%;
        animation: waveShift 3s ease-in-out infinite;
        opacity: 0.22;
        z-index: -1;
      }
      /* ===== Pulse outline ===== */
      @keyframes pulseOutline {
        0% { box-shadow: 0 0 0 0 rgba(59,130,246,0.45); }
        70% { box-shadow: 0 0 0 12px rgba(59,130,246,0); }
        100% { box-shadow: 0 0 0 0 rgba(59,130,246,0); }
      }
      .btn-mic--listening {
        box-shadow: 0 14px 38px rgba(0,0,0,0.28), inset 0 0 0 1px rgba(255,255,255,0.08);
        animation: pulseOutline 1.9s ease-out infinite;
      }
      .listening-badge { backdrop-filter: blur(6px); }
      `}</style>
      <style jsx global>{`
        html,
        body {
          overflow-y: auto !important;
        }
      `}</style>
    </>
  );
}
