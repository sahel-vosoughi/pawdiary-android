package app.pawdiary.mobile;
import java.time.*;

final class AlarmTime {
    private AlarmTime(){}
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
