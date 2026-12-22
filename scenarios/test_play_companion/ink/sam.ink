// Play companion test: the person two rooms from the start.
=== start ===
Sam: Hello. You found the back office.
+ [Say hello]
  Sam: Good to meet you. Robin is up front if you need anything.
  -> start
+ [Say goodbye]
  Sam: Bye for now.
  #exit_conversation
  -> start
