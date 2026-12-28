// Test control: a plain goodbye on "-> hub", so a reopen shows the goodbye line again.
// Sam also sets the global that opens a new choice for Ines.
VAR gb_parcel_ready = false

=== start ===
Sam: Alright? I'm Sam.
-> hub

=== hub ===
+ {not gb_parcel_ready} [Tell Ines there's a parcel for me.]
    Sam: Done. Go and ask her. #set_global:gb_parcel_ready:true
    -> hub
+ [What do you do here?]
    Sam: Mostly the phones.
    -> hub
+ [Cheers.]
    Sam: No bother. #exit_conversation
    -> hub
