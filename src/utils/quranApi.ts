import { SurahDetail, SurahSummary } from '../types/ramadan';

const SURAH_LIST_KEY = 'lentera_quran_surahs_v2';
const SURAH_DETAIL_PREFIX = 'lentera_quran_surah_v2_';

export const QARI_OPTIONS: { id: string; name: string }[] = [
  { id: '05', name: 'Misyari Rasyid Al-Afasy' },
  { id: '03', name: 'Abdurrahman As-Sudais' },
  { id: '01', name: 'Abdullah Al-Juhany' },
  { id: '02', name: 'Abdul Muhsin Al-Qasim' },
  { id: '04', name: 'Ibrahim Al-Dossari' },
];

export async function fetchAllSurahs(): Promise<SurahSummary[]> {
  try {
    const cached = localStorage.getItem(SURAH_LIST_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as SurahSummary[];
      if (Array.isArray(parsed) && parsed.length === 114) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  try {
    const res = await fetch('https://equran.id/api/v2/surat');
    if (!res.ok) throw new Error('Gagal memuat daftar surah');
    const json = await res.json();
    const list = json?.data as SurahSummary[];
    if (!Array.isArray(list)) throw new Error('Format daftar surah tidak valid');

    try {
      localStorage.setItem(SURAH_LIST_KEY, JSON.stringify(list));
    } catch {
      // Ignore quota
    }
    return list;
  } catch {
    // Fallback to AlQuran.cloud if equran.id is unreachable
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    if (!res.ok) throw new Error('Tidak dapat terhubung ke layanan Al-Qur’an');
    const json = await res.json();
    const raw = json?.data || [];
    return raw.map((item: any) => ({
      nomor: item.number,
      nama: item.name,
      namaLatin: item.englishName,
      jumlahAyat: item.numberOfAyahs,
      tempatTurun: item.revelationType === 'Meccan' ? 'Mekah' : 'Madinah',
      arti: item.englishNameTranslation,
      deskripsi: '',
      audioFull: {},
    }));
  }
}

export async function fetchSurahDetail(nomor: number): Promise<SurahDetail> {
  const cacheKey = `${SURAH_DETAIL_PREFIX}${nomor}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      return JSON.parse(cached) as SurahDetail;
    }
  } catch {
    // Ignore
  }

  try {
    const res = await fetch(`https://equran.id/api/v2/surat/${nomor}`);
    if (!res.ok) throw new Error('Gagal memuat detail surah');
    const json = await res.json();
    const detail = json?.data as SurahDetail;
    if (!detail || !Array.isArray(detail.ayat)) {
      throw new Error('Data surah tidak lengkap');
    }

    try {
      localStorage.setItem(cacheKey, JSON.stringify(detail));
    } catch {
      // Ignore storage quota
    }
    return detail;
  } catch {
    // Fallback to AlQuran.cloud Arabic + Indonesian translation
    const [arRes, idRes] = await Promise.all([
      fetch(`https://api.alquran.cloud/v1/surah/${nomor}`),
      fetch(`https://api.alquran.cloud/v1/surah/${nomor}/id.indonesian`),
    ]);
    if (!arRes.ok || !idRes.ok) {
      throw new Error('Tidak dapat memuat ayat surah. Periksa koneksi internet Anda.');
    }
    const [arJson, idJson] = await Promise.all([arRes.json(), idRes.json()]);
    const arData = arJson.data;
    const idData = idJson.data;

    return {
      nomor: arData.number,
      nama: arData.name,
      namaLatin: arData.englishName,
      jumlahAyat: arData.numberOfAyahs,
      tempatTurun: arData.revelationType === 'Meccan' ? 'Mekah' : 'Madinah',
      arti: arData.englishNameTranslation,
      deskripsi: '',
      audioFull: {},
      ayat: arData.ayahs.map((ayah: any, idx: number) => ({
        nomorAyat: ayah.numberInSurah,
        teksArab: ayah.text,
        teksLatin: '',
        teksIndonesia: idData.ayahs[idx]?.text || '',
        audio: {},
      })),
    };
  }
}
