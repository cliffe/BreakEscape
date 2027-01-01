# frozen_string_literal: true

module BreakEscape
  # EH1 blank cards: GET and POST /games/:id/writable_cards (rules in Game's WritableCards).
  # The browser sends a mode, a member id and a page version id; the server owns the rest.
  module WritableCardActions
    extend ActiveSupport::Concern

    # GET: the members the player may make a card for, and whether they can write or print.
    def writable_cards
      authorize @game, :show? if defined?(Pundit)
      return render_card_not_owner unless @game.player == current_player

      response.headers['Cache-Control'] = 'no-store'
      result = @game.writable_cards_view
      render json: result[:body], status: result[:status]
    end

    # POST { mode: 'write'|'print'|'give', member, version? }
    def make_writable_card
      authorize @game, :show? if defined?(Pundit)
      return render_card_not_owner unless @game.player == current_player

      result = with_game_lock do
        @game.make_writable_card!(mode: params[:mode], member: params[:member], version: params[:version])
      end
      add_held_writes_to_result!(result) # EH1: held-item flags
      render json: result[:body], status: result[:status]
    end

    private

    # A successful answer carries the globals this request wrote; an error answer is unchanged.
    def add_held_writes_to_result!(result)
      return unless result[:status] == :ok && @game.deduction_case?

      @game.add_server_writes_to_answer!(result[:body])
    end

    # POST inventory's answer to an add that names the blank card: the same as for an invented item.
    def render_blank_card_refused(item)
      render json: { success: false, message: "Item not found in scenario: #{echo_cut(item['type'])}" },
             status: :unprocessable_entity
    end

    # An extra blank already held (a repeat or retry) is a quiet success that adds nothing; any
    # other claim the rule refuses reads as an invented item.
    def render_extra_blank_claim(claim, item)
      return render json: { success: true, already: true } if claim == :already

      render_blank_card_refused(item)
    end

    def render_card_not_owner
      render json: { success: false, reason: 'not_your_game', error: 'Only the player can do that.' }, status: :forbidden
    end
  end
end
