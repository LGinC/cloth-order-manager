package apperr

type Error struct {
	Status int
	Msg    string
}

func (e Error) Error() string {
	return e.Msg
}

func Invalid(msg string) error {
	return Error{Status: 400, Msg: msg}
}

func Unauthorized(msg string) error {
	return Error{Status: 401, Msg: msg}
}

func NotFound(msg string) error {
	return Error{Status: 404, Msg: msg}
}

func Conflict(msg string) error {
	return Error{Status: 409, Msg: msg}
}
