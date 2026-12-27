import { CalendarView } from "../../components/CalendarView";
import { ActivityStrip } from "../../components/ActivityStrip";

export default function WargaKalender() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-charcoal">Kalender Terpadu</h1>
      <CalendarView />
      <ActivityStrip />
    </div>
  );
}
