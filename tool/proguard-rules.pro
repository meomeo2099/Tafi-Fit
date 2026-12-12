# WorkManager/Room instantiate the generated implementation by reflection
# during AndroidX Startup, before FlutterActivity can display errors.
-keep class androidx.work.impl.WorkDatabase { *; }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class * extends androidx.room.RoomDatabase {
    public <init>();
}
