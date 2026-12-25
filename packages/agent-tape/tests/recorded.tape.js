// Recorded by Stream Recorder: POST http://localhost/agent
// Milliseconds from the request, then the event, as agent-tape plays them.
export default {
  agent: {
    start: [
      [11,{"type":"RUN_STARTED","threadId":"t1","runId":"r1"}],
      [67,{"type":"TEXT_MESSAGE_START","messageId":"m1","role":"assistant"}],
      [148,{"type":"TEXT_MESSAGE_CONTENT","messageId":"m1","delta":"Looking up "}],
      [231,{"type":"TEXT_MESSAGE_CONTENT","messageId":"m1","delta":"your order."}],
      [313,{"type":"TOOL_CALL_START","toolCallId":"c1","toolCallName":"get_order"}],
      [355,{"type":"TOOL_CALL_ARGS","toolCallId":"c1","delta":"{\"id\":\"A-17\"}"}],
      [397,{"type":"TOOL_CALL_END","toolCallId":"c1"}],
      [1200,{"type":"TEXT_MESSAGE_CONTENT","messageId":"m1","delta":" It ships today."}],
      [1261,{"type":"TEXT_MESSAGE_END","messageId":"m1"}],
      [1324,{"type":"RUN_FINISHED","threadId":"t1","runId":"r1"}],
    ],
  },
};
