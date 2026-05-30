import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { doc, getDoc } from 'firebase/firestore'
import html2canvas from 'html2canvas'
import QRCode from 'qrcode'
import { db } from '../../firebase'
import { feeForMinutes, inr, istDateTime } from '../lib/time'
import LicensePlate from '../components/LicensePlate'
import PageTransition from '../components/PageTransition'
import { USER_APP_NAME } from '../lib/brand'

export default function Receipt() {
  const { sessionId } = useParams()
  const [s, setS] = useState(null)
  const [qr, setQr] = useState('')
  const boxRef = useRef(null)

  useEffect(() => {
    void getDoc(doc(db, 'parking_sessions', sessionId)).then((x) => setS(x.exists() ? { id: x.id, ...x.data() } : null))
    void QRCode.toDataURL(`parklane://receipt/${sessionId}`).then(setQr)
  }, [sessionId])

  const fee = s ? (s.fee ?? feeForMinutes(s.duration_mins || 0)) : 0

  const share = async () => {
    await navigator.share?.({ title: `${USER_APP_NAME} receipt`, text: `Receipt ${sessionId} · ${inr(fee)}` })
  }

  const download = async () => {
    if (!boxRef.current) return
    const canvas = await html2canvas(boxRef.current, { backgroundColor: '#ffffff', scale: 2 })
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `receipt_${sessionId}.png`
    a.click()
  }

  if (!s) return <PageTransition><section className="pt-6 text-slate-300">Loading receipt…</section></PageTransition>

  return (
    <PageTransition>
      <section className="pt-4">
        <div ref={boxRef} className="rounded-2xl bg-white p-4 text-slate-900">
          <p className="text-center text-xs tracking-[0.2em] text-slate-500">{USER_APP_NAME}</p>
          <h1 className="text-center text-xl font-black">Parking Receipt</h1>
          <p className="mt-1 text-xs text-slate-500">Receipt #{s.id}</p>
          <LicensePlate number={s.plate_number} className="mt-3" />
          <div className="mt-3 text-sm">
            <p>Entry: {istDateTime(s.entry_time)}</p>
            <p>Exit: {s.exit_time ? istDateTime(s.exit_time) : 'Still parked'}</p>
            <p>Duration: {Math.floor((s.duration_mins || 0) / 60)}h {(s.duration_mins || 0) % 60}m</p>
            <p>Rate: ₹30/hour</p>
            <p className="mt-2 text-2xl font-black">{inr(fee)}</p>
            <p className="text-xs text-slate-500">Camera: {s.device_id || s.slot_id || 'sensor'}</p>
          </div>
          {s.image_url && <img src={s.image_url} alt="car" className="mt-3 h-36 w-full rounded-xl object-cover" />}
          {qr && <img src={qr} alt="qr" className="mx-auto mt-3 h-24 w-24" />}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={share} className="h-12 rounded-xl bg-cyan-500 font-bold text-slate-900">Share Receipt</button>
          <button onClick={download} className="h-12 rounded-xl border border-cyan-300/40 text-cyan-100">Download Image</button>
        </div>
      </section>
    </PageTransition>
  )
}
