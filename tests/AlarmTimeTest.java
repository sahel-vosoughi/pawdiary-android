package app.pawdiary.mobile;
import java.time.*;

public class AlarmTimeTest {
  static void check(String start,String clock,String date,String skip,String expected,ZoneId zone){
    long now=LocalDateTime.parse(start).atZone(zone).toInstant().toEpochMilli();
    long next=AlarmTime.after(now,zone,clock,date,skip);
    long wanted=expected==null?Long.MAX_VALUE:LocalDateTime.parse(expected).atZone(zone).toInstant().toEpochMilli();
    if(next!=wanted)throw new AssertionError(start+" "+clock+" expected "+expected);
  }
  public static void main(String[] args){
    ZoneId z=ZoneId.of("Asia/Tehran");
    check("2026-12-17T06:00","08:00","","","2026-12-17T08:00",z);
    check("2026-12-17T08:00","08:00","","","2026-12-18T08:00",z);
    check("2026-12-17T07:59","08:00","","2026-12-17","2026-12-18T08:00",z);
    check("2026-12-31T23:59","00:00","","","2027-01-01T00:00",z);
    check("2026-12-17T23:59","23:30","2026-12-17","",null,z);
    check("2026-12-17T23:59","23:30","2026-12-19","","2026-12-19T23:30",z);
    check("2026-03-07T10:00","08:00","","","2026-03-08T08:00",ZoneId.of("America/New_York"));
    long due=1704090000000L;
    assert AlarmTime.dueForDelivery(true,false,due,due,false,z.getId(),z);
    assert AlarmTime.dueForDelivery(false,true,due,due,false,z.getId(),z);
    assert !AlarmTime.dueForDelivery(true,false,due,due,true,z.getId(),z);
    assert !AlarmTime.dueForDelivery(true,false,due,due,false,"America/New_York",z);
    assert !AlarmTime.dueForDelivery(false,true,due,due,false,"",z);
    assert !AlarmTime.dueForDelivery(true,false,due,due-2000,false,z.getId(),z);
    assert !AlarmTime.dueForDelivery(false,false,due,due,false,z.getId(),z);
    System.out.println("Daily recurrence, skip date, midnight, DST and one-off reminders passed.");
  }
}
