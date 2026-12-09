import { Route, Routes, Navigate } from 'react-router-dom'
import Dashboard from '../pages/anggota/Dashboard'
import Kegiatan from '../pages/anggota/Kegiatan'
import Pengumuman from '../pages/anggota/Pengumuman'
import ScanAbsensi from '../pages/anggota/ScanAbsensi'
import Kas from '../pages/anggota/Kas'

const AnggotaRoute = () => {
  return (
    <Routes>
        <Route index element={<Navigate to='dashboard' replace/>}/>
        <Route path='dashboard' element={<Dashboard/>}/>
        <Route path='kegiatan' element={<Kegiatan/>}/>
        <Route path='absen' element={<ScanAbsensi/>}/>
        <Route path='pengumuman' element={<Pengumuman/>}/>
        <Route path='kas' element={<Kas/>}/>
    </Routes>
  )
}

export default AnggotaRoute