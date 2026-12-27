import { CalendarView } from "../../components/CalendarView";
import { ActivityStrip } from "../../components/ActivityStrip";

export default function KetuaKalender() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Kalender Terpadu</h1>
      <CalendarView />
      <ActivityStrip scope="kegiatan" title="Jejak audit Kalender & Kegiatan" />
    </div>
  );
}
