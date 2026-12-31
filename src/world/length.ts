// How long something is that goes so far along each way. (Not `Math.hypot`: that one lays down a list for every answer, which is swept up later, takes three times as long, and is not the same to the last digit in every browser. Where it is asked thousands of times
// in a picture, among the bones and round the whale, this one is used.)
export const hypot = (a: number, b: number, c = 0): number => Math.sqrt(a * a + b * b + c * c);
