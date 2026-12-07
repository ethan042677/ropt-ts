const None: unique symbol = Symbol("None");
type Option<T> = NonNullable<T> | typeof None;

const find = () => {
    let sum;
    return sum ? null : undefined
}
function def(): Option<number> {
    let sum = find();
    if(sum == null) {
        return None;
    }
    return sum;
}

