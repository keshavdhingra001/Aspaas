import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLE, ok, fail, nowSeconds, parseBody } from "./lib/common.mjs";

export const handler = async (event) => {
  const requestId = event.pathParameters?.requestId;
  if (!requestId) return fail(400, "requestId is required");

  let completedBy = "";
  try {
    completedBy = String(parseBody(event).completedBy ?? "").trim();
  } catch {
    /* body is optional here */
  }

  try {
    const res = await ddb.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { requestId },
        // Only an existing, still-open request can be completed.
        // This makes a double tap (or two providers racing) safe.
        ConditionExpression: "attribute_exists(requestId) AND #s = :open",
        UpdateExpression:
          "SET #s = :done, completedAt = :t, completedBy = :by",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: {
          ":open": "open",
          ":done": "completed",
          ":t": nowSeconds(),
          ":by": completedBy || "provider",
        },
        ReturnValues: "ALL_NEW",
      })
    );
    return ok(res.Attributes);
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      return fail(409, "That request is already completed or no longer exists");
    }
    throw err;
  }
};
