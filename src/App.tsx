import React, { useState, useRef } from "react";
import {
  Camera,
  Upload,
  Image as ImageIcon,
  FileText,
  Sparkles,
  RefreshCw,
  Download,
  Layers,
  Hourglass,
  BookOpen,
  Coins,
  Cpu,
  Server,
  Info,
  TrendingUp,
  Award,
  CheckCircle,
  Code
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface StructuredAnalysis {
  nama_objek: string;
  komposisi: string;
  sejarah: string;
  manfaat: string;
  estimasi_harga: string;
  informasi_tambahan: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"analyzer" | "blueprint">("analyzer");
  
  // Image & Camera States
  const [image, setImage] = useState<string | null>(null);
  const [imgWidth, setImgWidth] = useState<number | null>(null);
  const [imgHeight, setImgHeight] = useState<number | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [dragOver, setDragOver] = useState<boolean>(false);
  
  // AI & Generation States
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysis, setAnalysis] = useState<StructuredAnalysis | null>(null);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Core camera capture implementation
  const startCamera = async () => {
    setIsCameraActive(true);
    setError(null);
    setImage(null);
    setAnalysis(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err: any) {
      console.error("Camera error:", err);
      setError(
        "Gagal mengakses kamera. Mohon berikan izin kamera pada peramban Anda, atau gunakan opsi Unggah File."
      );
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext("2d");
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg");
        setImage(dataUrl);
        setImgWidth(video.videoWidth);
        setImgHeight(video.videoHeight);
        stopCamera();
      }
    }
  };

  // Drag and drop / local file selection handlers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Harap hanya mengunggah file gambar (JPEG, PNG, WEBP).");
      return;
    }
    setError(null);
    setAnalysis(null);

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      const img = new Image();
      img.onload = () => {
        setImgWidth(img.naturalWidth);
        setImgHeight(img.naturalHeight);
        setImage(base64);
      };
      img.src = base64;
    };
    reader.readAsDataURL(file);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const onDragLeave = () => {
    setDragOver(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  // Perform Gemini AI Analysis
  const performAnalysis = async () => {
    if (!image) return;
    setIsAnalyzing(true);
    setError(null);
    setAnalysis(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ image }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Gagal melakukan analisis gambar");
      }

      const data = await res.json();
      setAnalysis(data);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Koneksi terputus atau terjadi kesalahan dalam server.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Trigger Word (.docx) generation
  const downloadDocx = async () => {
    if (!image || !analysis) return;
    setIsDownloading(true);
    setError(null);

    try {
      const res = await fetch("/api/generate-docx", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image,
          analysis,
          imgWidth,
          imgHeight,
        }),
      });

      if (!res.ok) {
        throw new Error("Gagal mengunduh dokumen laporan");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      
      const fileName = `Laporan_Analisis_${analysis.nama_objek?.replace(/[^a-zA-Z0-9]/g, "_") || "AI"}.docx`;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Gagal memproses dokumen laporan.");
    } finally {
      setIsDownloading(false);
    }
  };

  const resetAll = () => {
    setImage(null);
    setImgWidth(null);
    setImgHeight(null);
    setAnalysis(null);
    setError(null);
    stopCamera();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased">
      {/* Upper Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-600 p-1.5 rounded-lg text-white flex items-center justify-center">
              <Sparkles className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-800 tracking-tight leading-none">
                AI Image Analyzer
              </h1>
              <span className="text-[10px] text-slate-500 font-medium">
                Document generator
              </span>
            </div>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-lg space-x-1">
            <button
              onClick={() => setActiveTab("analyzer")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === "analyzer"
                  ? "bg-white text-blue-600 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Interactive Tools
            </button>
            <button
              onClick={() => setActiveTab("blueprint")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeTab === "blueprint"
                  ? "bg-white text-blue-600 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Blueprint & Tech Stack
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <AnimatePresence mode="wait">
          {activeTab === "analyzer" ? (
            <motion.div
              key="analyzer"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              {/* Introduction Banner */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between space-y-4 md:space-y-0">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-slate-900">
                    Alat Analisis Gambar & Generator Laporan Sistematis
                  </h2>
                  <p className="text-sm text-slate-500 max-w-3xl">
                    Ambil foto secara langsung atau unggah gambar. AI Vision kami akan menganalisis nama objek, komposisi bahan, sejarah latar belakang, serta kegunaan, lalu menyusunnya menjadi file laporan Word (.docx) siap pakai dalam hitungan detik.
                  </p>
                </div>
                {image && (
                  <button
                    onClick={resetAll}
                    className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-3 py-2 rounded-lg transition-all"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Mulai Ulang</span>
                  </button>
                )}
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl text-rose-800 text-xs flex items-center space-x-3">
                  <span className="font-bold flex-shrink-0 bg-rose-100 px-2 py-1 rounded-sm">
                    Error
                  </span>
                  <span>{error}</span>
                </div>
              )}

              {/* Workstage Split view */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Side: Images Operations */}
                <div className="lg:col-span-5 bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
                    <ImageIcon className="h-4 w-4 text-slate-400" />
                    <span>Media Unggah & Pengambilan Foto</span>
                  </h3>

                  {/* Camera view screen if active */}
                  {isCameraActive ? (
                    <div className="relative rounded-xl overflow-hidden bg-black border border-slate-800 aspect-video flex flex-col justify-between">
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-4 left-0 right-0 flex justify-center space-x-4 px-4 bg-gradient-to-t from-black/80 to-transparent pt-10">
                        <button
                          onClick={capturePhoto}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 px-5 rounded-full flex items-center space-x-2 shadow-lg transition-all"
                        >
                          <Camera className="h-4 w-4" />
                          <span>Ambil Gambar</span>
                        </button>
                        <button
                          onClick={stopCamera}
                          className="bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs py-2 px-4 rounded-full transition-all"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : image ? (
                    /* Image preview wrapper rendering actual width and dimensions */
                    <div className="space-y-3">
                      <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 max-h-[360px] flex items-center justify-center">
                        <img
                          src={image}
                          alt="Uploaded material preview"
                          className="max-h-[360px] w-auto object-contain"
                        />
                        <div className="absolute top-2 right-2 bg-black/60 text-white px-2 py-1 rounded-md text-[10px] font-mono select-none">
                          {imgWidth} x {imgHeight} px
                        </div>
                      </div>

                      {!analysis && !isAnalyzing && (
                        <div className="flex space-x-3 pt-2">
                          <button
                            onClick={performAnalysis}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2.5 px-4 rounded-lg flex items-center justify-center space-x-2 shadow-xs transition-all cursor-pointer"
                          >
                            <Sparkles className="h-4 w-4 animate-spin" />
                            <span>Analisis Sekarang dengan AI</span>
                          </button>
                          <button
                            onClick={resetAll}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 rounded-lg transition-all"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Drag over zone and standard selector */
                    <div
                      onDragOver={onDragOver}
                      onDragLeave={onDragLeave}
                      onDrop={onDrop}
                      className={`border-2 border-dashed rounded-xl p-8 text-center flex flex-col items-center justify-center space-y-4 transition-all ${
                        dragOver
                          ? "border-blue-500 bg-blue-50/50"
                          : "border-slate-300 hover:border-slate-400 bg-slate-50"
                      }`}
                    >
                      <div className="bg-blue-100/80 p-3 rounded-full text-blue-600">
                        <Upload className="h-6 w-6" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-700">
                          Seret dan lepas gambar Anda ke sini
                        </p>
                        <p className="text-xs text-slate-500">
                          Mendukung PNG, JPG, JPEG, WEBP
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3 pt-1 w-full max-w-xs">
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="flex-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-semibold text-xs py-2.5 px-4 rounded-lg shadow-sm transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5 text-slate-500" />
                          <span>Pilih Berkas</span>
                        </button>
                        <button
                          onClick={startCamera}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2.5 px-4 rounded-lg shadow-xs transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          <span>Gunakan Kamera</span>
                        </button>
                      </div>

                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/*"
                        className="hidden"
                      />
                    </div>
                  )}

                  <div className="border-t border-slate-100 pt-4 px-2">
                    <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">
                      Panduan Input
                    </h4>
                    <ul className="text-xs text-slate-500 space-y-1.5 list-disc pl-4 font-medium">
                      <li>Pastikan gambar mendapatkan pencahayaan yang cukup.</li>
                      <li>Posisikan objek utama tepat di tengah bidang bidik.</li>
                      <li>Aplikasi ini mendukung analisis produk, sejarah, komoditas, dan barang antik.</li>
                    </ul>
                  </div>
                </div>

                {/* Right Side: Analysis Display and DOCX triggers */}
                <div className="lg:col-span-7 space-y-6">
                  {/* If Loading / Analyzing */}
                  {isAnalyzing && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center flex flex-col items-center justify-center space-y-5 shadow-xs">
                      <div className="relative flex items-center justify-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600"></div>
                        <Sparkles className="absolute h-5 w-5 text-blue-500 animate-pulse" />
                      </div>
                      <div className="space-y-1.5">
                        <h4 className="text-sm font-bold text-slate-800 animate-pulse">
                          Sedang Menganalisis Gambar...
                        </h4>
                        <p className="text-xs text-slate-500 max-w-sm">
                          Menghubungi AI Vision Engine untuk mengekstraksi spesifikasi, komposisi objek, latar belakang sejarah, dan nilai perkiraan pasar. Mohon tunggu.
                        </p>
                      </div>

                      {/* Skeleton loader simulation */}
                      <div className="w-full space-y-3 pt-4 border-t border-slate-100 max-w-md">
                        <div className="h-3 bg-slate-100 rounded-full w-3/4 animate-pulse"></div>
                        <div className="h-3 bg-slate-100 rounded-full w-5/6 animate-pulse"></div>
                        <div className="h-3 bg-slate-100 rounded-full w-1/2 animate-pulse"></div>
                      </div>
                    </div>
                  )}

                  {/* If Empty state */}
                  {!image && !isAnalyzing && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center flex flex-col items-center justify-center space-y-4 shadow-xs">
                      <div className="bg-slate-100 p-4 rounded-full text-slate-400">
                        <FileText className="h-8 w-8" />
                      </div>
                      <div className="space-y-1.5 max-w-sm text-center">
                        <h4 className="text-sm font-bold text-slate-800">
                          Hasil Penyelidikan AI Kosong
                        </h4>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Anda belum mengunggah atau memotret gambar apa pun saat ini. Mulailah dengan mengunggah gambar produk di sebelah kiri untuk melihat keajaiban analisis AI.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Ready to Analyze (Image provided click to analyze) */}
                  {image && !analysis && !isAnalyzing && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center flex flex-col items-center justify-center space-y-4 shadow-xs">
                      <div className="bg-blue-50 p-4 rounded-full text-blue-600 animate-bounce">
                        <Sparkles className="h-6 w-6" />
                      </div>
                      <div className="space-y-2 max-w-md">
                        <h4 className="text-sm font-bold text-slate-800">
                          Gambar Berhasil Dimuat!
                        </h4>
                        <p className="text-xs text-slate-500">
                          Gambar Anda telah siap. Klik tombol biru di bawah ini untuk memulai pemrosesan mendalam menggunakan model **Gemini 3.5 AI** dan memformulasikan laporan struktural lengkap.
                        </p>
                      </div>
                      <button
                        onClick={performAnalysis}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2.5 px-6 rounded-lg shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer mt-2"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>Mulai Analisis Sekarang</span>
                      </button>
                    </div>
                  )}

                  {/* Display Analysis Output */}
                  {analysis && !isAnalyzing && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-4"
                    >
                      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-5">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-100 pb-4 space-y-3 sm:space-y-0">
                          <div>
                            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider">
                              Hasil Analisis Spesifikasi AI
                            </h3>
                            <h4 className="text-lg font-bold text-slate-800">
                              Laporan: {analysis.nama_objek}
                            </h4>
                          </div>

                          <button
                            onClick={downloadDocx}
                            disabled={isDownloading}
                            className={`px-4 py-2 rounded-lg text-xs font-bold text-white flex items-center space-x-1.5 shadow-md hover:shadow-lg transition-all ${
                              isDownloading
                                ? "bg-slate-400 cursor-not-allowed"
                                : "bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                            }`}
                          >
                            {isDownloading ? (
                              <>
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                <span>Menyusun Dokumen...</span>
                              </>
                            ) : (
                              <>
                                <Download className="h-3.5 w-3.5" />
                                <span>Unduh Laporan (.DOCX)</span>
                              </>
                            )}
                          </button>
                        </div>

                        {/* Bento Style Specification Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Nama Objek */}
                          <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-100 space-y-2">
                            <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
                              <Award className="h-3.5 w-3.5 text-orange-500" />
                              <span>Nama Objek / Produk</span>
                            </h5>
                            <p className="text-xs font-bold text-slate-800 leading-relaxed">
                              {analysis.nama_objek}
                            </p>
                          </div>

                          {/* Estimasi Harga */}
                          <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-100 space-y-2">
                            <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
                              <Coins className="h-3.5 w-3.5 text-emerald-500" />
                              <span>Estimasi Harga / Nilai Pasar</span>
                            </h5>
                            <p className="text-xs font-bold text-emerald-700 leading-relaxed">
                              {analysis.estimasi_harga}
                            </p>
                          </div>

                          {/* Bahan Baku */}
                          <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-100 space-y-2 font-sans md:col-span-2">
                            <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
                              <Layers className="h-3.5 w-3.5 text-blue-500" />
                              <span>Bahan Baku / Komposisi</span>
                            </h5>
                            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                              {analysis.komposisi}
                            </p>
                          </div>

                          {/* Sejarah */}
                          <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-100 space-y-2 md:col-span-2">
                            <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
                              <Hourglass className="h-3.5 w-3.5 text-purple-500" />
                              <span>Sejarah / Latar Belakang / Asal-usul</span>
                            </h5>
                            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                              {analysis.sejarah}
                            </p>
                          </div>

                          {/* Manfaat */}
                          <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-100 space-y-2 md:col-span-2">
                            <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
                              <BookOpen className="h-3.5 w-3.5 text-teal-500" />
                              <span>Manfaat / Kegunaan</span>
                            </h5>
                            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line font-medium">
                              {analysis.manfaat}
                            </p>
                          </div>

                          {/* Info Tambahan */}
                          <div className="p-4 bg-yellow-50/40 rounded-xl border border-yellow-100 space-y-2 md:col-span-2">
                            <h5 className="text-[11px] font-bold text-amber-600 uppercase tracking-wider flex items-center space-x-1">
                              <Info className="h-3.5 w-3.5 text-amber-500" />
                              <span>Informasi Tambahan yang Relevan</span>
                            </h5>
                            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                              {analysis.informasi_tambahan}
                            </p>
                          </div>
                        </div>

                        {/* Export Prompt banner */}
                        <div className="p-4 bg-slate-100 rounded-xl flex items-center justify-between flex-wrap gap-4">
                          <div className="flex items-center space-x-2">
                            <CheckCircle className="h-5 w-5 text-emerald-500 flex-shrink-0" />
                            <p className="text-xs text-slate-600 font-medium leading-normal">
                              Dokumen laporan siap diunggah dan menyertakan foto lampiran di bagian header dalam MS Word.
                            </p>
                          </div>
                          <button
                            onClick={downloadDocx}
                            disabled={isDownloading}
                            className={`px-4 py-2 rounded-lg text-xs font-bold text-white flex items-center space-x-1 ${
                              isDownloading
                                ? "bg-slate-400 cursor-not-allowed"
                                : "bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                            }`}
                          >
                            <Download className="h-3 w-3" />
                            <span>Unduh Sekarang</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : (
            /* Blueprint Tab Section */
            <motion.div
              key="blueprint"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                <div className="border-b border-slate-100 pb-4 mb-6">
                  <h2 className="text-xl font-bold text-slate-800">
                    Blueprint Arsitektur & Rekomendasi Tech Stack
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sistem "AI Image Analyzer & Document Generator" Skala Enterprise.
                  </p>
                </div>

                {/* Grid layout of blueprint components */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 leading-relaxed text-sm text-slate-600">
                  {/* System Architecture Blueprint */}
                  <div className="bg-slate-50 rounded-xl p-5 border border-slate-100 space-y-4">
                    <h3 className="font-bold text-slate-800 flex items-center space-x-2">
                      <Cpu className="h-4 w-4 text-blue-600" />
                      <span>Alur Arsitektur Sistem</span>
                    </h3>

                    <div className="space-y-3 pl-1 text-xs">
                      {/* Step 1 */}
                      <div className="flex space-x-3 items-start">
                        <div className="bg-blue-600 text-white rounded-full w-5 h-5 flex items-center justify-center font-bold font-mono text-[10px] flex-shrink-0 mt-0.5">
                          1
                        </div>
                        <div>
                          <p className="font-bold text-slate-800">Media Input & Capture</p>
                          <p className="text-slate-500">
                            Client-to-hardware access meminta akses stream kamera via `getUserMedia` untuk capture frame langsung, atau menggunakan browser `FileReader` API untuk memproses file image drop sebagai base64 string.
                          </p>
                        </div>
                      </div>

                      {/* Step 2 */}
                      <div className="flex space-x-3 items-start">
                        <div className="bg-blue-600 text-white rounded-full w-5 h-5 flex items-center justify-center font-bold font-mono text-[10px] flex-shrink-0 mt-0.5">
                          2
                        </div>
                        <div>
                          <p className="font-bold text-slate-800">Secure Payload API Route</p>
                          <p className="text-slate-500">
                            Base64 dikirim ke Express API endpoint `/api/analyze`. Mengingat payload gambar berukuran besar, Express middleware membatasi limit payload size hingga `15mb` untuk mencegah runtime parsing error.
                          </p>
                        </div>
                      </div>

                      {/* Step 3 */}
                      <div className="flex space-x-3 items-start">
                        <div className="bg-blue-600 text-white rounded-full w-5 h-5 flex items-center justify-center font-bold font-mono text-[10px] flex-shrink-0 mt-0.5">
                          3
                        </div>
                        <div>
                          <p className="font-bold text-slate-800">Gemini 3.5 Vision Orchestration</p>
                          <p className="text-slate-500">
                            Server mengonversi payload ke format inlineData biner, lalu mengirimkannya ke model asisten cerdas `gemini-3.5-flash` dengan system schema JSON yang ketat guna mengembalikan output struktural terperinci.
                          </p>
                        </div>
                      </div>

                      {/* Step 4 */}
                      <div className="flex space-x-3 items-start">
                        <div className="bg-blue-600 text-white rounded-full w-5 h-5 flex items-center justify-center font-bold font-mono text-[10px] flex-shrink-0 mt-0.5">
                          4
                        </div>
                        <div>
                          <p className="font-bold text-slate-800">DOCX Layout Compiler Engine</p>
                          <p className="text-slate-500">
                            Dengan data hasil interpretasi AI, server menginisialisasi document sections, scale original user image dengan formula aspect ratio yang aman, menyusun metadata, mengompilasi biner .docx, dan meluncurkannya untuk client-side saving.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Recommended Tech Stack */}
                  <div className="bg-slate-50 rounded-xl p-5 border border-slate-100 space-y-4">
                    <h3 className="font-bold text-slate-800 flex items-center space-x-2">
                      <Server className="h-4 w-4 text-emerald-600" />
                      <span>Rekomendasi Tech Stack</span>
                    </h3>

                    <div className="space-y-4 text-xs">
                      <div>
                        <p className="font-bold text-slate-800 flex items-center space-x-1.5">
                          <code className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded-sm font-semibold">
                            Frontend
                          </code>
                          <span>React + TypeScript + Tailwind CSS</span>
                        </p>
                        <p className="text-slate-500 mt-1">
                          Sangat responsif untuk rendering data cepat, visual state dinamis, serta integrasi input input native media device browser yang andal.
                        </p>
                      </div>

                      <div>
                        <p className="font-bold text-slate-800 flex items-center space-x-1.5">
                          <code className="bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded-sm font-semibold">
                            Sisi API
                          </code>
                          <span>Express / Node.js (Full-Stack Proxy)</span>
                        </p>
                        <p className="text-slate-500 mt-1">
                          Proxy backend diperlukan guna menutupi kunci rahasia API Key agar tidak terekspos di browser client.
                        </p>
                      </div>

                      <div>
                        <p className="font-bold text-slate-800 flex items-center space-x-1.5">
                          <code className="bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-sm font-semibold">
                            AI Core
                          </code>
                          <span>@google/genai SDK (Model: gemini-3.5-flash)</span>
                        </p>
                        <p className="text-slate-500 mt-1">
                          Model AI generasi terbaru yang sangat efisien untuk multimodal processing (input teks dan gambar) dengan latensi minimal.
                        </p>
                      </div>

                      <div>
                        <p className="font-bold text-slate-800 flex items-center space-x-1.5">
                          <code className="bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-sm font-semibold">
                            Docx Generator
                          </code>
                          <span>npm docx / officegen</span>
                        </p>
                        <p className="text-slate-500 mt-1">
                          Mudah dikonfigurasi langsung di runtime server tanpa dependensi ke MS Word bawaan. Mengonversi paragraf, judul, dan biner citra secara andal.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Clean Code Snippet Example Section */}
                <div className="mt-6 p-5 bg-slate-900 rounded-xl space-y-3">
                  <h4 className="text-xs font-bold text-slate-100 flex items-center space-x-2">
                    <Code className="h-4 w-4 text-amber-500" />
                    <span>Contoh Implementasi Pengiriman Data (Client-Side REST)</span>
                  </h4>
                  <pre className="text-[11px] font-mono text-slate-300 bg-slate-950 p-4 rounded-lg overflow-x-auto">
{`// Mengirim Gambar Base64 dan Menerima JSON dari AI
async function analyzeImage(base64Image) {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: base64Image })
  });
  
  if (!response.ok) throw new Error('Analisis Gagal');
  return await response.json();
}`}
                  </pre>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Styled Footer */}
      <footer className="bg-white border-t border-slate-200 mt-auto py-4">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-400 font-medium">
          © {new Date().getFullYear()} AI Image Analyzer & Document Generator. Dibuat secara otomatis dengan standar fungsionalitas visual modern.
        </div>
      </footer>
    </div>
  );
}
