package app.pawdiary.mobile;
import java.time.*;

final class AlarmTime {
    private AlarmTime(){}
    /** Do not replay a cutoff that belongs to an invalidated schedule or a different zone. */
    static boolean dueForDelivery(boolean fired,boolean launch,long due,long now,boolean retry,String storedZone,ZoneId zone){
        if(retry||!zone.getId().equals(storedZone))return false;
        return (fired&&due<=now+1000)||(launch&&due<=now);
    }

    // Work in local calendar dates. Adding 24 hours would move a meal on a DST change.
    static long after(long now,ZoneId zone,String clock,String date,String skip){
        LocalTime time=LocalTime.parse(clock);
        boolean daily=date.isEmpty();
        LocalDate day=daily?Instant.ofEpochMilli(now).atZone(zone).toLocalDate():LocalDate.parse(date);
        for(int i=0;i<3;i++){
            long at=day.atTime(time).atZone(zone).toInstant().toEpochMilli();
            if(at>now&&!day.toString().equals(skip))return at;
            if(!daily)break;
            day=day.plusDays(1);
        }
        return Long.MAX_VALUE;
    }
}
